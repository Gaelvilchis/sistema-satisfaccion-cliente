const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const DB_FILE = path.join(__dirname, 'database.json');

class LocalDB {
    constructor() {
        this.data = {};
        this.isLoaded = false;
    }

    async connect() {
        try {
            const content = await fs.readFile(DB_FILE, 'utf8');
            this.data = JSON.parse(content);
        } catch (error) {
            if (error.code === 'ENOENT') {
                this.data = {};
                await this.save();
            } else {
                throw error;
            }
        }
        this.isLoaded = true;
    }

    async save() {
        await fs.writeFile(DB_FILE, JSON.stringify(this.data, null, 2), 'utf8');
    }

    db(dbName) {
        return new DatabaseWrapper(this);
    }
}

class DatabaseWrapper {
    constructor(localDb) {
        this.localDb = localDb;
    }

    collection(name) {
        if (!this.localDb.data[name]) {
            this.localDb.data[name] = [];
        }
        return new CollectionWrapper(this.localDb, name);
    }
}

// Función auxiliar para coincidencias básicas de queries
function matchQuery(doc, query) {
    if (!query || Object.keys(query).length === 0) return true;
    for (const key in query) {
        if (key === '$or') {
            const orConditions = query[key];
            if (!Array.isArray(orConditions)) return false;
            let orMatch = false;
            for (const condition of orConditions) {
                if (matchQuery(doc, condition)) {
                    orMatch = true;
                    break;
                }
            }
            if (!orMatch) return false;
            continue;
        }

        const condition = query[key];
        if (condition && typeof condition === 'object' && ('$regex' in condition)) {
            let regexStr = condition.$regex;
            let options = condition.$options || '';
            let regex;
            if (regexStr instanceof RegExp) {
                regex = regexStr;
            } else {
                try {
                    regex = new RegExp(regexStr, options);
                } catch (e) {
                    return false;
                }
            }
            if (!regex.test(doc[key])) {
                return false;
            }
        } else if (doc[key] !== condition) {
            return false;
        }
    }
    return true;
}

class CollectionWrapper {
    constructor(localDb, name) {
        this.localDb = localDb;
        this.name = name;
    }

    get items() {
        return this.localDb.data[this.name];
    }

    find(query = {}) {
        const results = this.items.filter(doc => matchQuery(doc, query));
        
        // Simular el cursor de MongoDB con toArray
        const cursor = {
            toArray: async () => results,
            sort: (sortObj) => {
                 const sorted = [...results];
                 for (const key in sortObj) {
                     sorted.sort((a, b) => {
                         if (a[key] < b[key]) return -1 * sortObj[key];
                         if (a[key] > b[key]) return 1 * sortObj[key];
                         return 0;
                     });
                 }
                 cursor.toArray = async () => sorted;
                 return cursor;
            }
        };
        return cursor;
    }

    async findOne(query) {
        return this.items.find(doc => matchQuery(doc, query)) || null;
    }

    async insertOne(doc) {
        const newDoc = { ...doc };
        if (!newDoc._id) {
            newDoc._id = crypto.randomUUID();
        }
        this.items.push(newDoc);
        await this.localDb.save();
        return { insertedId: newDoc._id };
    }

    async updateOne(query, update) {
        const doc = this.items.find(d => matchQuery(d, query));
        if (doc) {
            if (update.$set) {
                Object.assign(doc, update.$set);
            } else {
                Object.assign(doc, update);
            }
            await this.localDb.save();
            return { modifiedCount: 1 };
        }
        return { modifiedCount: 0 };
    }

    async deleteOne(query) {
        const index = this.items.findIndex(d => matchQuery(d, query));
        if (index !== -1) {
            this.items.splice(index, 1);
            await this.localDb.save();
            return { deletedCount: 1 };
        }
        return { deletedCount: 0 };
    }

    async deleteMany(query) {
        const initialLength = this.items.length;
        if (!query || Object.keys(query).length === 0) {
            this.localDb.data[this.name] = [];
        } else {
            this.localDb.data[this.name] = this.items.filter(d => !matchQuery(d, query));
        }
        const deletedCount = initialLength - this.localDb.data[this.name].length;
        if (deletedCount > 0) {
            await this.localDb.save();
        }
        return { deletedCount };
    }

    async countDocuments(query = {}) {
        return this.items.filter(doc => matchQuery(doc, query)).length;
    }
}

const client = new LocalDB();
module.exports = client;
