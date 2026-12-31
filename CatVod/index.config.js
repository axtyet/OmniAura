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
  color: [],
  alist: [],
  // 标准猫源结构 (CatPawOpen 约定): App 跨订阅扫描/注入认分网盘对象
  // ali.token / quark.cookie / uc.cookie|token / y115.cookie / baidu.cookie 等
  ali: { token: "" },
  quark: { cookie: "" },
  uc: { cookie: "", token: "", refresh_token: "" },
  y115: { cookie: "" },
  baidu: { cookie: "" },
  tianyi: { cookie: "", username: "", password: "" },
  pan123: { cookie: "", token: "", username: "", password: "" },
  pikpak: { cookie: "", token: "", username: "", password: "", refresh_token: "" },
  xunlei: { cookie: "", token: "", refresh_token: "" },
  // 兼容旧版自创结构, 与上面双写
  pan: {
    ali_token: "",
    quark_cookie: "",
    uc_cookie: "",
    uc_token: "",
    uc_refresh_token: "",
    y115_cookie: "",
    baidu_cookie: "",
    tianyi_cookie: "",
    pan123_cookie: "",
    pan123_token: "",
    pikpak_cookie: "",
    xunlei_cookie: ""
  }
};
