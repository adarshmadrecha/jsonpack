/*
 Copyright (c) 2013, Rodrigo González, SASUD All Rights Reserved.
 Available via MIT LICENSE. See https://github.com/rgcl/jsonpack/blob/main/LICENSE.md for details.
 */
'use strict';

const TOKEN_TRUE = -1;
const TOKEN_FALSE = -2;
const TOKEN_NULL = -3;
const TOKEN_EMPTY_STRING = -4;
const TOKEN_UNDEFINED = -5;
const TOKEN_DATE = -6;

// Compact leaf tags: (index << 3) | kind  (always >= 0; tokens stay negative)
const KIND_STRING = 1;
const KIND_INTEGER = 2;
const KIND_FLOAT = 3;
const KIND_DATE = 4;

const ENCODE_RE = /[+ |^%]/g;
const NEEDS_ENCODE_RE = /[+ |^%]/;
const ENCODE_MAP = {
    ' ': '+',
    '+': '%2B',
    '|': '%7C',
    '^': '%5E',
    '%': '%25'
};

const DECODE_RE = /\+|%2B|%7C|%5E|%25/g;
const DECODE_MAP = {
    '+': ' ',
    '%2B': '+',
    '%7C': '|',
    '%5E': '^',
    '%25': '%'
};

// Cache common base36 encodings (dictionary indices are usually small)
const BASE36_CACHE_SIZE = 2048;
const BASE36_CACHE = new Array(BASE36_CACHE_SIZE);
for (let i = 0; i < BASE36_CACHE_SIZE; i++) {
    BASE36_CACHE[i] = i.toString(36).toUpperCase();
}

const _encode = (str) => {
    if (typeof str !== 'string') return str;
    if (!NEEDS_ENCODE_RE.test(str)) return str;
    ENCODE_RE.lastIndex = 0;
    return str.replace(ENCODE_RE, (a) => ENCODE_MAP[a]);
};

const _decode = (str) => {
    if (typeof str !== 'string') return str;
    // Fast path: most dictionary strings need no unescaping
    if (str.indexOf('+') === -1 && str.indexOf('%') === -1) return str;
    DECODE_RE.lastIndex = 0;
    return str.replace(DECODE_RE, (a) => DECODE_MAP[a]);
};

const _base10To36 = (number) => {
    if (number >= 0 && number < BASE36_CACHE_SIZE) return BASE36_CACHE[number];
    return number.toString(36).toUpperCase();
};
const _base36To10 = (number) => parseInt(number, 36);

const pack = (json, options = {}) => {
    const verbose = options.verbose || false;

    verbose && console.log('Normalize the JSON Object');
    json = typeof json === 'string' ? JSON.parse(json) : json;

    verbose && console.log('Creating empty dictionary');
    const dictionary = {
        strings: Object.create(null),
        integers: Object.create(null),
        floats: Object.create(null),
        stringsLen: 0,
        integersLen: 0,
        floatsLen: 0
    };

    verbose && console.log('Creating the AST');
    const ast = (function recursiveAstBuilder(item) {
        verbose && console.log('Calling recursiveAstBuilder with ' + JSON.stringify(item));

        if (item === null) return TOKEN_NULL;
        if (typeof item === 'undefined') return TOKEN_UNDEFINED;

        if (item instanceof Date) {
            const encoded = _encode(item.toISOString());
            const existing = dictionary.strings[encoded];
            if (existing !== undefined) return (existing << 3) | KIND_DATE;
            const index = dictionary.stringsLen++;
            dictionary.strings[encoded] = index;
            return (index << 3) | KIND_DATE;
        }

        if (Array.isArray(item)) {
            const node = new Array(item.length + 1);
            node[0] = '@';
            for (let i = 0; i < item.length; i++) {
                node[i + 1] = recursiveAstBuilder(item[i]);
            }
            return node;
        }

        const type = typeof item;

        if (type === 'object') {
            const keys = Object.keys(item);
            const node = new Array(keys.length * 2 + 1);
            node[0] = '$';
            let p = 1;
            for (let k = 0; k < keys.length; k++) {
                const key = keys[k];
                node[p++] = recursiveAstBuilder(key);
                node[p++] = recursiveAstBuilder(item[key]);
            }
            return node;
        }

        if (item === '') return TOKEN_EMPTY_STRING;

        if (type === 'string') {
            const encoded = _encode(item);
            const existing = dictionary.strings[encoded];
            if (existing !== undefined) return (existing << 3) | KIND_STRING;
            const index = dictionary.stringsLen++;
            dictionary.strings[encoded] = index;
            return (index << 3) | KIND_STRING;
        }

        if (type === 'number' && item % 1 === 0) {
            const encoded = _base10To36(item);
            const existing = dictionary.integers[encoded];
            if (existing !== undefined) return (existing << 3) | KIND_INTEGER;
            const index = dictionary.integersLen++;
            dictionary.integers[encoded] = index;
            return (index << 3) | KIND_INTEGER;
        }

        if (type === 'number') {
            const key = String(item);
            const existing = dictionary.floats[key];
            if (existing !== undefined) return (existing << 3) | KIND_FLOAT;
            const index = dictionary.floatsLen++;
            dictionary.floats[key] = index;
            return (index << 3) | KIND_FLOAT;
        }

        if (type === 'boolean') {
            return item ? TOKEN_TRUE : TOKEN_FALSE;
        }

        throw new Error('Unexpected argument of type ' + typeof item);
    })(json);

    const stringLength = dictionary.stringsLen;
    const integerLength = dictionary.integersLen;
    const integerOffset = stringLength;
    const floatOffset = stringLength + integerLength;

    verbose && console.log('Parsing the dictionary');

    const getSortedKeys = (dict, len) => {
        const arr = new Array(len);
        for (const key in dict) arr[dict[key]] = key;
        return arr;
    };

    // Structure parts collected then joined (avoids quadratic string concat)
    const structureParts = [];

    verbose && console.log('Parsing the structure');

    (function emitParts(item) {
        verbose && console.log('Calling recursiveParser with ' + JSON.stringify(item));

        if (Array.isArray(item)) {
            structureParts.push(item[0]);
            const last = item.length - 1;
            for (let i = 1; i <= last; i++) {
                emitParts(item[i]);
                if (i !== last) structureParts.push('|');
            }
            structureParts.push(']');
            return;
        }

        if (item < 0) {
            structureParts.push(String(item));
            return;
        }

        const kind = item & 7;
        const index = item >>> 3;

        if (kind === KIND_STRING) {
            structureParts.push(_base10To36(index));
            return;
        }
        if (kind === KIND_INTEGER) {
            structureParts.push(_base10To36(integerOffset + index));
            return;
        }
        if (kind === KIND_FLOAT) {
            structureParts.push(_base10To36(floatOffset + index));
            return;
        }
        if (kind === KIND_DATE) {
            structureParts.push(String(TOKEN_DATE), '|', _base10To36(index));
            return;
        }

        throw new TypeError('The item is alien!');
    })(ast);

    verbose && console.log('Ending parser');

    const packed =
        getSortedKeys(dictionary.strings, stringLength).join('|') +
        '^' +
        getSortedKeys(dictionary.integers, integerLength).join('|') +
        '^' +
        getSortedKeys(dictionary.floats, dictionary.floatsLen).join('|') +
        '^' +
        structureParts.join('');

    if (options.debug) return { dictionary, ast, packed };
    return packed;
};

const unpack = (packed, options = {}) => {
    const rawBuffers = packed.split('^');
    const dictionary = [];

    options.verbose && console.log('Building dictionary');

    let buffer = rawBuffers[0];
    if (buffer !== '') {
        const parts = buffer.split('|');
        for (let i = 0; i < parts.length; i++) dictionary.push(_decode(parts[i]));
    }

    buffer = rawBuffers[1];
    if (buffer !== '') {
        const parts = buffer.split('|');
        for (let i = 0; i < parts.length; i++) dictionary.push(_base36To10(parts[i]));
    }

    buffer = rawBuffers[2];
    if (buffer !== '') {
        const parts = buffer.split('|');
        for (let i = 0; i < parts.length; i++) dictionary.push(parseFloat(parts[i]));
    }

    options.verbose && console.log('Tokenizing the structure');

    // Manual scan with base-36 accumulation (faster than slice-per-token for short indices)
    let number36 = '';
    const tokens = [];
    const raw = rawBuffers[3];
    for (let i = 0, rawLen = raw.length; i < rawLen; i++) {
        const symbol = raw[i];
        if (symbol === '|' || symbol === '$' || symbol === '@' || symbol === ']') {
            if (number36) {
                tokens.push(_base36To10(number36));
                number36 = '';
            }
            if (symbol !== '|') tokens.push(symbol);
        } else {
            number36 += symbol;
        }
    }

    const tokensLength = tokens.length;
    let tokensIndex = 0;

    options.verbose && console.log('Starting recursive parser');

    return (function recursiveUnpackerParser() {
        const type = tokens[tokensIndex++];

        if (type === '@') {
            const node = [];
            for (; tokensIndex < tokensLength; tokensIndex++) {
                const value = tokens[tokensIndex];
                if (value === ']') return node;
                if (value === '@' || value === '$') {
                    node.push(recursiveUnpackerParser());
                } else if (value === TOKEN_DATE) {
                    node.push(new Date(dictionary[tokens[++tokensIndex]]));
                } else {
                    switch (value) {
                        case TOKEN_TRUE:         node.push(true);      break;
                        case TOKEN_FALSE:        node.push(false);     break;
                        case TOKEN_NULL:         node.push(null);      break;
                        case TOKEN_UNDEFINED:    node.push(undefined); break;
                        case TOKEN_EMPTY_STRING: node.push('');        break;
                        default:                 node.push(dictionary[value]);
                    }
                }
            }
            return node;
        }

        if (type === '$') {
            const node = {};
            for (; tokensIndex < tokensLength; tokensIndex++) {
                let key = tokens[tokensIndex];
                if (key === ']') return node;
                key = key === TOKEN_EMPTY_STRING ? '' : dictionary[key];

                const value = tokens[++tokensIndex];
                if (value === '@' || value === '$') {
                    node[key] = recursiveUnpackerParser();
                } else if (value === TOKEN_DATE) {
                    node[key] = new Date(dictionary[tokens[++tokensIndex]]);
                } else {
                    switch (value) {
                        case TOKEN_TRUE:         node[key] = true;      break;
                        case TOKEN_FALSE:        node[key] = false;     break;
                        case TOKEN_NULL:         node[key] = null;      break;
                        case TOKEN_UNDEFINED:    node[key] = undefined; break;
                        case TOKEN_EMPTY_STRING: node[key] = '';        break;
                        default:                 node[key] = dictionary[value];
                    }
                }
            }
            return node;
        }

        throw new TypeError("Bad token '" + type + "' isn't a type");
    })();
};

module.exports = { pack, unpack };
