'use strict';

/** Synthetic datasets used by the in-repo benchmark. */

function makeGeoJSON(n) {
    const features = [];
    for (let i = 0; i < n; i++) {
        features.push({
            type: 'Feature',
            geometry: {
                type: 'Point',
                coordinates: [-73.98 + (i % 100) * 0.001, 40.74 + Math.floor(i / 100) * 0.001]
            },
            properties: {
                name: 'Point-' + (i % 50),
                category: ['park', 'cafe', 'shop', 'station'][i % 4],
                id: i,
                active: i % 2 === 0
            }
        });
    }
    return { type: 'FeatureCollection', features };
}

function makeEcommerce(n) {
    const products = [];
    for (let i = 0; i < n; i++) {
        products.push({
            id: i,
            sku: 'SKU-' + (1000 + (i % 200)),
            name: 'Product ' + (i % 80),
            price: Math.round((9.99 + (i % 50) * 1.5) * 100) / 100,
            currency: 'USD',
            tags: ['sale', 'new', 'popular', 'limited'][i % 4],
            stock: i % 100,
            meta: {
                brand: ['Acme', 'Globex', 'Initech', 'Umbrella'][i % 4],
                rating: (i % 5) + 1,
                reviews: i % 30
            }
        });
    }
    return { products, page: 1, total: n, currency: 'USD' };
}

function makeApiResponse(n) {
    const users = [];
    for (let i = 0; i < n; i++) {
        users.push({
            id: i,
            username: 'user' + (i % 100),
            email: 'user' + (i % 100) + '@example.com',
            role: ['admin', 'editor', 'viewer', 'guest'][i % 4],
            active: i % 3 !== 0,
            profile: {
                firstName: 'First' + (i % 40),
                lastName: 'Last' + (i % 40),
                locale: ['en', 'es', 'fr', 'de'][i % 4],
                timezone: 'UTC'
            },
            createdAt: '2024-0' + ((i % 9) + 1) + '-15T12:00:00.000Z'
        });
    }
    return { data: users, meta: { count: n, offset: 0, limit: n } };
}

function makeNested(depth, breadth) {
    if (depth <= 0) {
        return { value: 'leaf', n: breadth, flag: true };
    }
    const children = [];
    for (let i = 0; i < breadth; i++) {
        children.push(makeNested(depth - 1, Math.max(1, breadth - 1)));
    }
    return { type: 'node', depth, children, label: 'L' + depth };
}

function makeMixedArray(n) {
    const arr = [];
    for (let i = 0; i < n; i++) {
        arr.push({
            i,
            s: 'str-' + (i % 20),
            f: i * 0.1,
            b: i % 2 === 0,
            n: null,
            e: '',
            nested: { a: i % 10, b: 'x' + (i % 5) }
        });
    }
    return arr;
}

module.exports = {
    'geojson-small': () => makeGeoJSON(50),
    'geojson-medium': () => makeGeoJSON(500),
    'geojson-large': () => makeGeoJSON(2000),
    'ecommerce-small': () => makeEcommerce(50),
    'ecommerce-medium': () => makeEcommerce(500),
    'ecommerce-large': () => makeEcommerce(2000),
    'api-small': () => makeApiResponse(50),
    'api-medium': () => makeApiResponse(500),
    'api-large': () => makeApiResponse(2000),
    'nested-deep': () => makeNested(5, 3),
    'mixed-array': () => makeMixedArray(1000),
    'plain-object': () => ({
        string: 'hello',
        integer: 1989,
        float: 1.2,
        true: true,
        false: false,
        null: null
    })
};
