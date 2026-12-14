import { connect as connect } from '../../src/Database.js'
import { invalid } from '../../src/Utils/Error.js'

export const sqlite   = 'sqlite:memory';
// mysql2 3.x refuses to fetch the server's public key for caching_sha2_password
// authentication over a non-TLS connection unless allowPublicKeyRetrieval is set
export const mysql    = {
  engine:   'mysql',
  host:     'localhost',
  database: 'test',
  user:     'test',
  password: 'test',
  allowPublicKeyRetrieval: true,
};
export const postgres = 'postgres://test:test@localhost/test';

const configs = {
  mysql, postgres, sqlite
}

// returns a copy of object configs because connect() modifies them
export const databaseConfig = engine => {
  const config = configs[engine] || invalid('engine', engine)
  return typeof config === 'object' ? { ...config } : config
}

export const defaultConfig = {
  database: databaseConfig('sqlite'),
};

export const createDatabase = async (config=defaultConfig) => connect(config);

export const database = createDatabase();

export class MockDatabase {
  engine: string
  constructor() {
    this.engine = 'MockEngine'
  }
  raw(...args) {
    return "[RAW:" + args.join(':') + "]";
  }
  quote(name) {
    return name
      .split(/\./)
      .map( part => '"' + part + '"')
      .join('.');
  }
}

export const mockDatabase = new MockDatabase()


