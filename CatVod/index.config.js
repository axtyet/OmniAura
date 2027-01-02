var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.config.js
var index_config_exports = {};
__export(index_config_exports, {
  default: () => index_config_default
});
module.exports = __toCommonJS(index_config_exports);
var index_config_default = {
  ali: {
    token: ""
  },
  quark: {
    cookie: ""
  },
  uc: {
    cookie: "",
    token: "",
    refresh_token: ""
  },
  y115: {
    cookie: ""
  },
  baidu: {
    cookie: ""
  },
  tianyi: {
    cookie: "",
    username: "",
    password: ""
  },
  pikpak: {
    cookie: "",
    token: "",
    username: "",
    password: "",
    refresh_token: ""
  },
  pan123: {
    cookie: "",
    token: "",
    username: "",
    password: ""
  },
  xunlei: {
    cookie: "",
    token: "",
    refresh_token: ""
  },
  danmu: {
    urls: [
      { address: "https://dandan.wenjian.de/wenjian", name: "稳健" },
      { address: "https://dmfl.us.ci", name: "Uncle Joel" },
      { address: "https://danmu.qianting168.com/456765847636987622146901", name: "小助理" }
    ],
    format: "xml",
    autoPush: true,
    autoPushBlacklist: []
  },
  alist: [],
  color: []
};
