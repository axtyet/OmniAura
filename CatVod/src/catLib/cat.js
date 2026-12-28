// assets://js/lib/cat.js 的 Node 垫片
import CryptoJS from 'crypto-js';
import * as cheerioModule from 'cheerio';
import _ from 'lodash';

globalThis.CryptoJS = CryptoJS;
export const Crypto = CryptoJS;
export const cheerio = cheerioModule;
export const load = cheerioModule.load;
export { _ };
export default { Crypto, cheerio, load, _ };
