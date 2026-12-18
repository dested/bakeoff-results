#!/usr/bin/env node
const __filename_url = require('url').pathToFileURL(__filename).href;
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/ws/lib/constants.js
var require_constants = __commonJS({
  "node_modules/ws/lib/constants.js"(exports2, module2) {
    "use strict";
    var BINARY_TYPES = ["nodebuffer", "arraybuffer", "fragments"];
    var hasBlob = typeof Blob !== "undefined";
    if (hasBlob) BINARY_TYPES.push("blob");
    module2.exports = {
      BINARY_TYPES,
      CLOSE_TIMEOUT: 3e4,
      EMPTY_BUFFER: Buffer.alloc(0),
      GUID: "258EAFA5-E914-47DA-95CA-C5AB0DC85B11",
      hasBlob,
      kForOnEventAttribute: Symbol("kIsForOnEventAttribute"),
      kListener: Symbol("kListener"),
      kStatusCode: Symbol("status-code"),
      kWebSocket: Symbol("websocket"),
      NOOP: () => {
      }
    };
  }
});

// node_modules/ws/lib/buffer-util.js
var require_buffer_util = __commonJS({
  "node_modules/ws/lib/buffer-util.js"(exports2, module2) {
    "use strict";
    var { websocketMask, websocketUnmask } = require("http");
    var {
      types: { isAnyArrayBuffer }
    } = require("util");
    var { EMPTY_BUFFER } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    function concat(list, totalLength) {
      if (list.length === 0) return EMPTY_BUFFER;
      if (list.length === 1) return list[0];
      const target = Buffer.allocUnsafe(totalLength);
      let offset = 0;
      for (let i = 0; i < list.length; i++) {
        const buf = list[i];
        target.set(buf, offset);
        offset += buf.length;
      }
      if (offset < totalLength) {
        return new FastBuffer(target.buffer, target.byteOffset, offset);
      }
      return target;
    }
    function concatSlow(list, totalLength) {
      if (list.length === 0) return EMPTY_BUFFER;
      if (list.length === 1) {
        const buf = list[0];
        if (buf.length === buf.buffer.byteLength) return buf;
        const target2 = Buffer.allocUnsafeSlow(buf.length);
        target2.set(buf);
        return target2;
      }
      const target = Buffer.allocUnsafeSlow(totalLength);
      let offset = 0;
      for (let i = 0; i < list.length; i++) {
        const buf = list[i];
        target.set(buf, offset);
        offset += buf.length;
      }
      if (offset < totalLength) {
        return new FastBuffer(target.buffer, target.byteOffset, offset);
      }
      return target;
    }
    function _mask(source, mask, output, offset, length) {
      for (let i = 0; i < length; i++) {
        output[offset + i] = source[i] ^ mask[i & 3];
      }
    }
    function _unmask(buffer, mask) {
      for (let i = 0; i < buffer.length; i++) {
        buffer[i] ^= mask[i & 3];
      }
    }
    function toArrayBuffer(buf) {
      if (buf.length === buf.buffer.byteLength) {
        return buf.buffer;
      }
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
    }
    function toBuffer(data) {
      toBuffer.readOnly = true;
      if (Buffer.isBuffer(data)) return data;
      let buf;
      if (isAnyArrayBuffer(data)) {
        buf = new FastBuffer(data);
      } else if (ArrayBuffer.isView(data)) {
        buf = new FastBuffer(data.buffer, data.byteOffset, data.byteLength);
      } else {
        buf = Buffer.from(data);
        toBuffer.readOnly = false;
      }
      return buf;
    }
    module2.exports = {
      concat,
      concatSlow,
      mask: _mask,
      toArrayBuffer,
      toBuffer,
      unmask: _unmask
    };
    if (websocketMask) {
      module2.exports.mask = function(source, mask, output, offset, length) {
        if (length < 24) _mask(source, mask, output, offset, length);
        else websocketMask(source, mask, output, offset, length);
      };
      module2.exports.unmask = function(buffer, mask) {
        if (buffer.length < 24) _unmask(buffer, mask);
        else websocketUnmask(buffer, mask);
      };
    } else if (!process.env.WS_NO_BUFFER_UTIL) {
      try {
        const bufferUtil = require("bufferutil");
        module2.exports.mask = function(source, mask, output, offset, length) {
          if (length < 48) _mask(source, mask, output, offset, length);
          else bufferUtil.mask(source, mask, output, offset, length);
        };
        module2.exports.unmask = function(buffer, mask) {
          if (buffer.length < 32) _unmask(buffer, mask);
          else bufferUtil.unmask(buffer, mask);
        };
      } catch (e) {
      }
    }
  }
});

// node_modules/ws/lib/limiter.js
var require_limiter = __commonJS({
  "node_modules/ws/lib/limiter.js"(exports2, module2) {
    "use strict";
    var kDone = Symbol("kDone");
    var kRun = Symbol("kRun");
    var Limiter = class {
      /**
       * Creates a new `Limiter`.
       *
       * @param {Number} [concurrency=Infinity] The maximum number of jobs allowed
       *     to run concurrently
       */
      constructor(concurrency) {
        this[kDone] = () => {
          this.pending--;
          this[kRun]();
        };
        this.concurrency = concurrency || Infinity;
        this.jobs = [];
        this.pending = 0;
      }
      /**
       * Adds a job to the queue.
       *
       * @param {Function} job The job to run
       * @public
       */
      add(job) {
        this.jobs.push(job);
        this[kRun]();
      }
      /**
       * Removes a job from the queue and runs it if possible.
       *
       * @private
       */
      [kRun]() {
        if (this.pending === this.concurrency) return;
        if (this.jobs.length) {
          const job = this.jobs.shift();
          this.pending++;
          job(this[kDone]);
        }
      }
    };
    module2.exports = Limiter;
  }
});

// node_modules/ws/lib/permessage-deflate.js
var require_permessage_deflate = __commonJS({
  "node_modules/ws/lib/permessage-deflate.js"(exports2, module2) {
    "use strict";
    var zlib = require("zlib");
    var bufferUtil = require_buffer_util();
    var Limiter = require_limiter();
    var { kStatusCode } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    var TRAILER = Buffer.from([0, 0, 255, 255]);
    var kPerMessageDeflate = Symbol("permessage-deflate");
    var kTotalLength = Symbol("total-length");
    var kCallback = Symbol("callback");
    var kBuffers = Symbol("buffers");
    var kError = Symbol("error");
    var windowBitsRegex = /^(?:[89]|1[0-5])$/;
    var zlibLimiter;
    var PerMessageDeflate2 = class {
      /**
       * Creates a PerMessageDeflate instance.
       *
       * @param {Object} [options] Configuration options
       * @param {(Boolean|Number)} [options.clientMaxWindowBits] Advertise support
       *     for, or request, a custom client window size
       * @param {Boolean} [options.clientNoContextTakeover=false] Advertise/
       *     acknowledge disabling of client context takeover
       * @param {Number} [options.concurrencyLimit=10] The number of concurrent
       *     calls to zlib
       * @param {Boolean} [options.isServer=false] Create the instance in either
       *     server or client mode
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {(Boolean|Number)} [options.serverMaxWindowBits] Request/confirm the
       *     use of a custom server window size
       * @param {Boolean} [options.serverNoContextTakeover=false] Request/accept
       *     disabling of server context takeover
       * @param {Number} [options.threshold=1024] Size (in bytes) below which
       *     messages should not be compressed if context takeover is disabled
       * @param {Object} [options.zlibDeflateOptions] Options to pass to zlib on
       *     deflate
       * @param {Object} [options.zlibInflateOptions] Options to pass to zlib on
       *     inflate
       */
      constructor(options) {
        this._options = options || {};
        this._threshold = this._options.threshold !== void 0 ? this._options.threshold : 1024;
        this._maxPayload = this._options.maxPayload | 0;
        this._isServer = !!this._options.isServer;
        this._deflate = null;
        this._inflate = null;
        this.params = null;
        if (!zlibLimiter) {
          const concurrency = this._options.concurrencyLimit !== void 0 ? this._options.concurrencyLimit : 10;
          zlibLimiter = new Limiter(concurrency);
        }
      }
      /**
       * @type {String}
       */
      static get extensionName() {
        return "permessage-deflate";
      }
      /**
       * Create an extension negotiation offer.
       *
       * @return {Object} Extension parameters
       * @public
       */
      offer() {
        const params = {};
        if (this._options.serverNoContextTakeover) {
          params.server_no_context_takeover = true;
        }
        if (this._options.clientNoContextTakeover) {
          params.client_no_context_takeover = true;
        }
        if (this._options.serverMaxWindowBits) {
          params.server_max_window_bits = this._options.serverMaxWindowBits;
        }
        if (this._options.clientMaxWindowBits) {
          params.client_max_window_bits = this._options.clientMaxWindowBits;
        } else if (this._options.clientMaxWindowBits == null) {
          params.client_max_window_bits = true;
        }
        return params;
      }
      /**
       * Accept an extension negotiation offer/response.
       *
       * @param {Array} configurations The extension negotiation offers/response
       * @return {Object} Accepted configuration
       * @public
       */
      accept(configurations) {
        configurations = this.normalizeParams(configurations);
        this.params = this._isServer ? this.acceptAsServer(configurations) : this.acceptAsClient(configurations);
        return this.params;
      }
      /**
       * Releases all resources used by the extension.
       *
       * @public
       */
      cleanup() {
        if (this._inflate) {
          this._inflate.close();
          this._inflate = null;
        }
        if (this._deflate) {
          const callback = this._deflate[kCallback];
          this._deflate.close();
          this._deflate = null;
          if (callback) {
            callback(
              new Error(
                "The deflate stream was closed while data was being processed"
              )
            );
          }
        }
      }
      /**
       *  Accept an extension negotiation offer.
       *
       * @param {Array} offers The extension negotiation offers
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsServer(offers) {
        const opts = this._options;
        const accepted = offers.find((params) => {
          if (opts.serverNoContextTakeover === false && params.server_no_context_takeover || params.server_max_window_bits && (opts.serverMaxWindowBits === false || typeof opts.serverMaxWindowBits === "number" && opts.serverMaxWindowBits > params.server_max_window_bits) || typeof opts.clientMaxWindowBits === "number" && (typeof params.client_max_window_bits === "number" ? opts.clientMaxWindowBits > params.client_max_window_bits : !params.client_max_window_bits)) {
            return false;
          }
          return true;
        });
        if (!accepted) {
          throw new Error("None of the extension offers can be accepted");
        }
        if (opts.serverNoContextTakeover) {
          accepted.server_no_context_takeover = true;
        }
        if (opts.clientNoContextTakeover) {
          accepted.client_no_context_takeover = true;
        }
        if (typeof opts.serverMaxWindowBits === "number") {
          accepted.server_max_window_bits = opts.serverMaxWindowBits;
        }
        if (typeof opts.clientMaxWindowBits === "number") {
          accepted.client_max_window_bits = opts.clientMaxWindowBits;
        } else if (accepted.client_max_window_bits === true || opts.clientMaxWindowBits === false) {
          delete accepted.client_max_window_bits;
        }
        return accepted;
      }
      /**
       * Accept the extension negotiation response.
       *
       * @param {Array} response The extension negotiation response
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsClient(response) {
        if (response.length > 1) {
          throw new Error("Multiple extension negotiation responses");
        }
        const params = response[0];
        if (!params.client_no_context_takeover) {
          if (this._options.clientNoContextTakeover) {
            params.client_no_context_takeover = true;
          }
        } else if (this._options.clientNoContextTakeover === false) {
          throw new Error('Unexpected parameter "client_no_context_takeover"');
        }
        if (this._options.serverNoContextTakeover && !params.server_no_context_takeover) {
          throw new Error('Missing parameter "server_no_context_takeover"');
        }
        if (!params.client_max_window_bits) {
          if (typeof this._options.clientMaxWindowBits === "number") {
            params.client_max_window_bits = this._options.clientMaxWindowBits;
          }
        } else if (this._options.clientMaxWindowBits === false || typeof this._options.clientMaxWindowBits === "number" && params.client_max_window_bits > this._options.clientMaxWindowBits) {
          throw new Error(
            'Unexpected or invalid parameter "client_max_window_bits"'
          );
        }
        if (typeof this._options.serverMaxWindowBits === "number" && (!params.server_max_window_bits || params.server_max_window_bits > this._options.serverMaxWindowBits)) {
          throw new Error('Missing or invalid parameter "server_max_window_bits"');
        }
        return params;
      }
      /**
       * Normalize parameters.
       *
       * @param {Array} configurations The extension negotiation offers/response
       * @return {Array} The offers/response with normalized parameters
       * @private
       */
      normalizeParams(configurations) {
        configurations.forEach((params) => {
          Object.keys(params).forEach((key) => {
            let value = params[key];
            if (value.length > 1) {
              throw new Error(`Parameter "${key}" must have only a single value`);
            }
            value = value[0];
            if (key === "client_max_window_bits") {
              if (value !== true) {
                if (!windowBitsRegex.test(value)) {
                  throw new TypeError(
                    `Invalid value for parameter "${key}": ${value}`
                  );
                }
                value = +value;
              } else if (!this._isServer) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
            } else if (key === "server_max_window_bits") {
              if (!windowBitsRegex.test(value)) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
              value = +value;
            } else if (key === "client_no_context_takeover" || key === "server_no_context_takeover") {
              if (value !== true) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
            } else {
              throw new Error(`Unknown parameter "${key}"`);
            }
            params[key] = value;
          });
        });
        return configurations;
      }
      /**
       * Decompress data. Concurrency limited.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      decompress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._decompress(data, fin, (err, result) => {
            done();
            callback(err, result);
          });
        });
      }
      /**
       * Compress data. Concurrency limited.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      compress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._compress(data, fin, (err, result) => {
            done();
            callback(err, result);
          });
        });
      }
      /**
       * Decompress data.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
      _decompress(data, fin, callback) {
        const endpoint = this._isServer ? "client" : "server";
        if (!this._inflate) {
          const key = `${endpoint}_max_window_bits`;
          const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
          this._inflate = zlib.createInflateRaw({
            ...this._options.zlibInflateOptions,
            windowBits
          });
          this._inflate[kPerMessageDeflate] = this;
          this._inflate[kTotalLength] = 0;
          this._inflate[kBuffers] = [];
          this._inflate.on("error", inflateOnError);
          this._inflate.on("data", inflateOnData);
        }
        this._inflate[kCallback] = callback;
        this._inflate.write(data);
        if (fin) this._inflate.write(TRAILER);
        this._inflate.flush(() => {
          const err = this._inflate[kError];
          if (err) {
            this._inflate.close();
            this._inflate = null;
            callback(err);
            return;
          }
          const concat = fin ? bufferUtil.concat : bufferUtil.concatSlow;
          const data2 = concat(this._inflate[kBuffers], this._inflate[kTotalLength]);
          if (this._inflate._readableState.endEmitted) {
            this._inflate.close();
            this._inflate = null;
          } else {
            this._inflate[kTotalLength] = 0;
            this._inflate[kBuffers] = [];
            if (fin && this.params[`${endpoint}_no_context_takeover`]) {
              this._inflate.reset();
            }
          }
          callback(null, data2);
        });
      }
      /**
       * Compress data.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
      _compress(data, fin, callback) {
        const endpoint = this._isServer ? "server" : "client";
        if (!this._deflate) {
          const key = `${endpoint}_max_window_bits`;
          const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
          this._deflate = zlib.createDeflateRaw({
            ...this._options.zlibDeflateOptions,
            windowBits
          });
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          this._deflate.on("data", deflateOnData);
        }
        this._deflate[kCallback] = callback;
        this._deflate.write(data);
        this._deflate.flush(zlib.Z_SYNC_FLUSH, () => {
          if (!this._deflate) {
            return;
          }
          let data2 = bufferUtil.concat(
            this._deflate[kBuffers],
            this._deflate[kTotalLength]
          );
          if (fin) {
            data2 = new FastBuffer(data2.buffer, data2.byteOffset, data2.length - 4);
          }
          this._deflate[kCallback] = null;
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          if (fin && this.params[`${endpoint}_no_context_takeover`]) {
            this._deflate.reset();
          }
          callback(null, data2);
        });
      }
    };
    module2.exports = PerMessageDeflate2;
    function deflateOnData(chunk) {
      this[kBuffers].push(chunk);
      this[kTotalLength] += chunk.length;
    }
    function inflateOnData(chunk) {
      this[kTotalLength] += chunk.length;
      if (this[kPerMessageDeflate]._maxPayload < 1 || this[kTotalLength] <= this[kPerMessageDeflate]._maxPayload) {
        this[kBuffers].push(chunk);
        return;
      }
      this[kError] = new RangeError("Max payload size exceeded");
      this[kError].code = "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH";
      this[kError][kStatusCode] = 1009;
      this.removeListener("data", inflateOnData);
      this.reset();
    }
    function inflateOnError(err) {
      this[kPerMessageDeflate]._inflate = null;
      if (this[kError]) {
        this[kCallback](this[kError]);
        return;
      }
      err[kStatusCode] = 1007;
      this[kCallback](err);
    }
  }
});

// node_modules/ws/lib/validation.js
var require_validation = __commonJS({
  "node_modules/ws/lib/validation.js"(exports2, module2) {
    "use strict";
    var { isUtf8 } = require("buffer");
    var { hasBlob } = require_constants();
    var tokenChars = [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 0 - 15
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 16 - 31
      0,
      1,
      0,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      1,
      1,
      0,
      1,
      1,
      0,
      // 32 - 47
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      0,
      0,
      0,
      // 48 - 63
      0,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      // 64 - 79
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      1,
      1,
      // 80 - 95
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      // 96 - 111
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      1,
      0,
      1,
      0
      // 112 - 127
    ];
    function isValidStatusCode(code) {
      return code >= 1e3 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006 || code >= 3e3 && code <= 4999;
    }
    function _isValidUTF8(buf) {
      const len = buf.length;
      let i = 0;
      while (i < len) {
        if ((buf[i] & 128) === 0) {
          i++;
        } else if ((buf[i] & 224) === 192) {
          if (i + 1 === len || (buf[i + 1] & 192) !== 128 || (buf[i] & 254) === 192) {
            return false;
          }
          i += 2;
        } else if ((buf[i] & 240) === 224) {
          if (i + 2 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || buf[i] === 224 && (buf[i + 1] & 224) === 128 || // Overlong
          buf[i] === 237 && (buf[i + 1] & 224) === 160) {
            return false;
          }
          i += 3;
        } else if ((buf[i] & 248) === 240) {
          if (i + 3 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || (buf[i + 3] & 192) !== 128 || buf[i] === 240 && (buf[i + 1] & 240) === 128 || // Overlong
          buf[i] === 244 && buf[i + 1] > 143 || buf[i] > 244) {
            return false;
          }
          i += 4;
        } else {
          return false;
        }
      }
      return true;
    }
    function isBlob(value) {
      return hasBlob && typeof value === "object" && typeof value.arrayBuffer === "function" && typeof value.type === "string" && typeof value.stream === "function" && (value[Symbol.toStringTag] === "Blob" || value[Symbol.toStringTag] === "File");
    }
    module2.exports = {
      isBlob,
      isValidStatusCode,
      isValidUTF8: _isValidUTF8,
      tokenChars
    };
    if (isUtf8) {
      module2.exports.isValidUTF8 = function(buf) {
        return buf.length < 24 ? _isValidUTF8(buf) : isUtf8(buf);
      };
    } else if (!process.env.WS_NO_UTF_8_VALIDATE) {
      try {
        const isValidUTF8 = require("utf-8-validate");
        module2.exports.isValidUTF8 = function(buf) {
          return buf.length < 32 ? _isValidUTF8(buf) : isValidUTF8(buf);
        };
      } catch (e) {
      }
    }
  }
});

// node_modules/ws/lib/receiver.js
var require_receiver = __commonJS({
  "node_modules/ws/lib/receiver.js"(exports2, module2) {
    "use strict";
    var { Writable } = require("stream");
    var PerMessageDeflate2 = require_permessage_deflate();
    var {
      BINARY_TYPES,
      EMPTY_BUFFER,
      kStatusCode,
      kWebSocket
    } = require_constants();
    var { concat, toArrayBuffer, unmask } = require_buffer_util();
    var { isValidStatusCode, isValidUTF8 } = require_validation();
    var FastBuffer = Buffer[Symbol.species];
    var GET_INFO = 0;
    var GET_PAYLOAD_LENGTH_16 = 1;
    var GET_PAYLOAD_LENGTH_64 = 2;
    var GET_MASK = 3;
    var GET_DATA = 4;
    var INFLATING = 5;
    var DEFER_EVENT = 6;
    var Receiver2 = class extends Writable {
      /**
       * Creates a Receiver instance.
       *
       * @param {Object} [options] Options object
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {String} [options.binaryType=nodebuffer] The type for binary data
       * @param {Object} [options.extensions] An object containing the negotiated
       *     extensions
       * @param {Boolean} [options.isServer=false] Specifies whether to operate in
       *     client or server mode
       * @param {Number} [options.maxBufferedChunks=0] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=0] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       */
      constructor(options = {}) {
        super();
        this._allowSynchronousEvents = options.allowSynchronousEvents !== void 0 ? options.allowSynchronousEvents : true;
        this._binaryType = options.binaryType || BINARY_TYPES[0];
        this._extensions = options.extensions || {};
        this._isServer = !!options.isServer;
        this._maxBufferedChunks = options.maxBufferedChunks | 0;
        this._maxFragments = options.maxFragments | 0;
        this._maxPayload = options.maxPayload | 0;
        this._skipUTF8Validation = !!options.skipUTF8Validation;
        this[kWebSocket] = void 0;
        this._bufferedBytes = 0;
        this._buffers = [];
        this._compressed = false;
        this._payloadLength = 0;
        this._mask = void 0;
        this._fragmented = 0;
        this._masked = false;
        this._fin = false;
        this._opcode = 0;
        this._totalPayloadLength = 0;
        this._messageLength = 0;
        this._numFragments = 0;
        this._fragments = [];
        this._errored = false;
        this._loop = false;
        this._state = GET_INFO;
      }
      /**
       * Implements `Writable.prototype._write()`.
       *
       * @param {Buffer} chunk The chunk of data to write
       * @param {String} encoding The character encoding of `chunk`
       * @param {Function} cb Callback
       * @private
       */
      _write(chunk, encoding, cb) {
        if (this._errored || this._opcode === 8 && this._state === GET_INFO) {
          cb();
          return;
        }
        if (this._maxBufferedChunks > 0 && this._buffers.length >= this._maxBufferedChunks) {
          cb(
            this.createError(
              RangeError,
              "Too many buffered chunks",
              false,
              1008,
              "WS_ERR_TOO_MANY_BUFFERED_PARTS"
            )
          );
          return;
        }
        this._bufferedBytes += chunk.length;
        this._buffers.push(chunk);
        this.startLoop(cb);
      }
      /**
       * Consumes `n` bytes from the buffered data.
       *
       * @param {Number} n The number of bytes to consume
       * @return {Buffer} The consumed bytes
       * @private
       */
      consume(n) {
        this._bufferedBytes -= n;
        if (n === this._buffers[0].length) {
          const buf = this._buffers.shift();
          if (!this._fin && !this._compressed && this._state === GET_DATA && buf.length !== buf.buffer.byteLength) {
            const dst2 = Buffer.allocUnsafeSlow(n);
            dst2.set(buf);
            return dst2;
          }
          return buf;
        }
        if (n < this._buffers[0].length) {
          const buf = this._buffers[0];
          this._buffers[0] = new FastBuffer(
            buf.buffer,
            buf.byteOffset + n,
            buf.length - n
          );
          if (!this._fin && !this._compressed && this._state === GET_DATA) {
            const dst2 = Buffer.allocUnsafeSlow(n);
            dst2.set(new Uint8Array(buf.buffer, buf.byteOffset, n));
            return dst2;
          }
          return new FastBuffer(buf.buffer, buf.byteOffset, n);
        }
        let dst;
        if (!this._fin && !this._compressed && this._state === GET_DATA) {
          dst = Buffer.allocUnsafeSlow(n);
        } else {
          dst = Buffer.allocUnsafe(n);
        }
        do {
          const buf = this._buffers[0];
          const offset = dst.length - n;
          if (n >= buf.length) {
            dst.set(this._buffers.shift(), offset);
          } else {
            dst.set(new Uint8Array(buf.buffer, buf.byteOffset, n), offset);
            this._buffers[0] = new FastBuffer(
              buf.buffer,
              buf.byteOffset + n,
              buf.length - n
            );
          }
          n -= buf.length;
        } while (n > 0);
        return dst;
      }
      /**
       * Starts the parsing loop.
       *
       * @param {Function} cb Callback
       * @private
       */
      startLoop(cb) {
        this._loop = true;
        do {
          switch (this._state) {
            case GET_INFO:
              this.getInfo(cb);
              break;
            case GET_PAYLOAD_LENGTH_16:
              this.getPayloadLength16(cb);
              break;
            case GET_PAYLOAD_LENGTH_64:
              this.getPayloadLength64(cb);
              break;
            case GET_MASK:
              this.getMask();
              break;
            case GET_DATA:
              this.getData(cb);
              break;
            case INFLATING:
            case DEFER_EVENT:
              this._loop = false;
              return;
          }
        } while (this._loop);
        if (!this._errored) cb();
      }
      /**
       * Reads the first two bytes of a frame.
       *
       * @param {Function} cb Callback
       * @private
       */
      getInfo(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        let buf = this._buffers[0];
        if (buf.length > 2) {
          this._bufferedBytes -= 2;
          this._buffers[0] = new FastBuffer(
            buf.buffer,
            buf.byteOffset + 2,
            buf.length - 2
          );
        } else {
          buf = this.consume(2);
        }
        if ((buf[0] & 48) !== 0) {
          const error = this.createError(
            RangeError,
            "RSV2 and RSV3 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_2_3"
          );
          cb(error);
          return;
        }
        const compressed = (buf[0] & 64) === 64;
        if (compressed && !this._extensions[PerMessageDeflate2.extensionName]) {
          const error = this.createError(
            RangeError,
            "RSV1 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_1"
          );
          cb(error);
          return;
        }
        this._fin = (buf[0] & 128) === 128;
        this._opcode = buf[0] & 15;
        this._payloadLength = buf[1] & 127;
        if (this._opcode === 0) {
          if (compressed) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (!this._fragmented) {
            const error = this.createError(
              RangeError,
              "invalid opcode 0",
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._opcode = this._fragmented;
        } else if (this._opcode === 1 || this._opcode === 2) {
          if (this._fragmented) {
            const error = this.createError(
              RangeError,
              `invalid opcode ${this._opcode}`,
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._compressed = compressed;
        } else if (this._opcode > 7 && this._opcode < 11) {
          if (!this._fin) {
            const error = this.createError(
              RangeError,
              "FIN must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_FIN"
            );
            cb(error);
            return;
          }
          if (compressed) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (this._payloadLength > 125 || this._opcode === 8 && this._payloadLength === 1) {
            const error = this.createError(
              RangeError,
              `invalid payload length ${this._payloadLength}`,
              true,
              1002,
              "WS_ERR_INVALID_CONTROL_PAYLOAD_LENGTH"
            );
            cb(error);
            return;
          }
        } else {
          const error = this.createError(
            RangeError,
            `invalid opcode ${this._opcode}`,
            true,
            1002,
            "WS_ERR_INVALID_OPCODE"
          );
          cb(error);
          return;
        }
        if (!this._fin && !this._fragmented) this._fragmented = this._opcode;
        this._masked = (buf[1] & 128) === 128;
        if (this._isServer) {
          if (!this._masked) {
            const error = this.createError(
              RangeError,
              "MASK must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_MASK"
            );
            cb(error);
            return;
          }
        } else if (this._masked) {
          const error = this.createError(
            RangeError,
            "MASK must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_MASK"
          );
          cb(error);
          return;
        }
        if (this._payloadLength === 126) this._state = GET_PAYLOAD_LENGTH_16;
        else if (this._payloadLength === 127) this._state = GET_PAYLOAD_LENGTH_64;
        else this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+16).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength16(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        this._payloadLength = this.consume(2).readUInt16BE(0);
        this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+64).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength64(cb) {
        if (this._bufferedBytes < 8) {
          this._loop = false;
          return;
        }
        const buf = this.consume(8);
        const num = buf.readUInt32BE(0);
        if (num > Math.pow(2, 53 - 32) - 1) {
          const error = this.createError(
            RangeError,
            "Unsupported WebSocket frame: payload length > 2^53 - 1",
            false,
            1009,
            "WS_ERR_UNSUPPORTED_DATA_PAYLOAD_LENGTH"
          );
          cb(error);
          return;
        }
        this._payloadLength = num * Math.pow(2, 32) + buf.readUInt32BE(4);
        this.haveLength(cb);
      }
      /**
       * Payload length has been read.
       *
       * @param {Function} cb Callback
       * @private
       */
      haveLength(cb) {
        if (this._payloadLength && this._opcode < 8) {
          this._totalPayloadLength += this._payloadLength;
          if (this._totalPayloadLength > this._maxPayload && this._maxPayload > 0) {
            const error = this.createError(
              RangeError,
              "Max payload size exceeded",
              false,
              1009,
              "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
            );
            cb(error);
            return;
          }
        }
        if (this._masked) this._state = GET_MASK;
        else this._state = GET_DATA;
      }
      /**
       * Reads mask bytes.
       *
       * @private
       */
      getMask() {
        if (this._bufferedBytes < 4) {
          this._loop = false;
          return;
        }
        this._mask = this.consume(4);
        this._state = GET_DATA;
      }
      /**
       * Reads data bytes.
       *
       * @param {Function} cb Callback
       * @private
       */
      getData(cb) {
        let data = EMPTY_BUFFER;
        if (this._payloadLength) {
          if (this._bufferedBytes < this._payloadLength) {
            this._loop = false;
            return;
          }
          data = this.consume(this._payloadLength);
          if (this._masked && (this._mask[0] | this._mask[1] | this._mask[2] | this._mask[3]) !== 0) {
            unmask(data, this._mask);
          }
        }
        this._mask = void 0;
        if (this._opcode > 7) {
          this.controlMessage(data, cb);
          return;
        }
        if (this._maxFragments > 0 && ++this._numFragments > this._maxFragments) {
          const error = this.createError(
            RangeError,
            "Too many message fragments",
            false,
            1008,
            "WS_ERR_TOO_MANY_BUFFERED_PARTS"
          );
          cb(error);
          return;
        }
        if (this._compressed) {
          this._state = INFLATING;
          this.decompress(data, cb);
          return;
        }
        if (data.length) {
          this._messageLength = this._totalPayloadLength;
          this._fragments.push(data);
        }
        this.dataMessage(cb);
      }
      /**
       * Decompresses data.
       *
       * @param {Buffer} data Compressed data
       * @param {Function} cb Callback
       * @private
       */
      decompress(data, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        perMessageDeflate.decompress(data, this._fin, (err, buf) => {
          if (err) return cb(err);
          if (buf.length) {
            this._messageLength += buf.length;
            if (this._messageLength > this._maxPayload && this._maxPayload > 0) {
              const error = this.createError(
                RangeError,
                "Max payload size exceeded",
                false,
                1009,
                "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
              );
              cb(error);
              return;
            }
            this._fragments.push(buf);
          }
          this.dataMessage(cb);
          if (this._state === GET_INFO) this.startLoop(cb);
        });
      }
      /**
       * Handles a data message.
       *
       * @param {Function} cb Callback
       * @private
       */
      dataMessage(cb) {
        if (!this._fin) {
          this._state = GET_INFO;
          return;
        }
        const messageLength = this._messageLength;
        const fragments = this._fragments;
        this._totalPayloadLength = 0;
        this._messageLength = 0;
        this._fragmented = 0;
        this._numFragments = 0;
        this._fragments = [];
        if (this._opcode === 2) {
          let data;
          if (this._binaryType === "nodebuffer") {
            data = concat(fragments, messageLength);
          } else if (this._binaryType === "arraybuffer") {
            data = toArrayBuffer(concat(fragments, messageLength));
          } else if (this._binaryType === "blob") {
            data = new Blob(fragments);
          } else {
            data = fragments;
          }
          if (this._allowSynchronousEvents) {
            this.emit("message", data, true);
            this._state = GET_INFO;
          } else {
            this._state = DEFER_EVENT;
            setImmediate(() => {
              this.emit("message", data, true);
              this._state = GET_INFO;
              this.startLoop(cb);
            });
          }
        } else {
          const buf = concat(fragments, messageLength);
          if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
            const error = this.createError(
              Error,
              "invalid UTF-8 sequence",
              true,
              1007,
              "WS_ERR_INVALID_UTF8"
            );
            cb(error);
            return;
          }
          if (this._state === INFLATING || this._allowSynchronousEvents) {
            this.emit("message", buf, false);
            this._state = GET_INFO;
          } else {
            this._state = DEFER_EVENT;
            setImmediate(() => {
              this.emit("message", buf, false);
              this._state = GET_INFO;
              this.startLoop(cb);
            });
          }
        }
      }
      /**
       * Handles a control message.
       *
       * @param {Buffer} data Data to handle
       * @return {(Error|RangeError|undefined)} A possible error
       * @private
       */
      controlMessage(data, cb) {
        if (this._opcode === 8) {
          if (data.length === 0) {
            this._loop = false;
            this.emit("conclude", 1005, EMPTY_BUFFER);
            this.end();
          } else {
            const code = data.readUInt16BE(0);
            if (!isValidStatusCode(code)) {
              const error = this.createError(
                RangeError,
                `invalid status code ${code}`,
                true,
                1002,
                "WS_ERR_INVALID_CLOSE_CODE"
              );
              cb(error);
              return;
            }
            const buf = new FastBuffer(
              data.buffer,
              data.byteOffset + 2,
              data.length - 2
            );
            if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
              const error = this.createError(
                Error,
                "invalid UTF-8 sequence",
                true,
                1007,
                "WS_ERR_INVALID_UTF8"
              );
              cb(error);
              return;
            }
            this._loop = false;
            this.emit("conclude", code, buf);
            this.end();
          }
          this._state = GET_INFO;
          return;
        }
        if (this._allowSynchronousEvents) {
          this.emit(this._opcode === 9 ? "ping" : "pong", data);
          this._state = GET_INFO;
        } else {
          this._state = DEFER_EVENT;
          setImmediate(() => {
            this.emit(this._opcode === 9 ? "ping" : "pong", data);
            this._state = GET_INFO;
            this.startLoop(cb);
          });
        }
      }
      /**
       * Builds an error object.
       *
       * @param {function(new:Error|RangeError)} ErrorCtor The error constructor
       * @param {String} message The error message
       * @param {Boolean} prefix Specifies whether or not to add a default prefix to
       *     `message`
       * @param {Number} statusCode The status code
       * @param {String} errorCode The exposed error code
       * @return {(Error|RangeError)} The error
       * @private
       */
      createError(ErrorCtor, message, prefix, statusCode, errorCode) {
        this._loop = false;
        this._errored = true;
        const err = new ErrorCtor(
          prefix ? `Invalid WebSocket frame: ${message}` : message
        );
        Error.captureStackTrace(err, this.createError);
        err.code = errorCode;
        err[kStatusCode] = statusCode;
        return err;
      }
    };
    module2.exports = Receiver2;
  }
});

// node_modules/ws/lib/sender.js
var require_sender = __commonJS({
  "node_modules/ws/lib/sender.js"(exports2, module2) {
    "use strict";
    var { Duplex } = require("stream");
    var { randomFillSync } = require("crypto");
    var {
      types: { isUint8Array }
    } = require("util");
    var PerMessageDeflate2 = require_permessage_deflate();
    var { EMPTY_BUFFER, kWebSocket, NOOP } = require_constants();
    var { isBlob, isValidStatusCode } = require_validation();
    var { mask: applyMask, toBuffer } = require_buffer_util();
    var kByteLength = Symbol("kByteLength");
    var maskBuffer = Buffer.alloc(4);
    var RANDOM_POOL_SIZE = 8 * 1024;
    var randomPool;
    var randomPoolPointer = RANDOM_POOL_SIZE;
    var DEFAULT = 0;
    var DEFLATING = 1;
    var GET_BLOB_DATA = 2;
    var Sender2 = class _Sender {
      /**
       * Creates a Sender instance.
       *
       * @param {Duplex} socket The connection socket
       * @param {Object} [extensions] An object containing the negotiated extensions
       * @param {Function} [generateMask] The function used to generate the masking
       *     key
       */
      constructor(socket, extensions, generateMask) {
        this._extensions = extensions || {};
        if (generateMask) {
          this._generateMask = generateMask;
          this._maskBuffer = Buffer.alloc(4);
        }
        this._socket = socket;
        this._firstFragment = true;
        this._compress = false;
        this._bufferedBytes = 0;
        this._queue = [];
        this._state = DEFAULT;
        this.onerror = NOOP;
        this[kWebSocket] = void 0;
      }
      /**
       * Frames a piece of data according to the HyBi WebSocket protocol.
       *
       * @param {(Buffer|String)} data The data to frame
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @return {(Buffer|String)[]} The framed data
       * @public
       */
      static frame(data, options) {
        let mask;
        let merge = false;
        let offset = 2;
        let skipMasking = false;
        if (options.mask) {
          mask = options.maskBuffer || maskBuffer;
          if (options.generateMask) {
            options.generateMask(mask);
          } else {
            if (randomPoolPointer === RANDOM_POOL_SIZE) {
              if (randomPool === void 0) {
                randomPool = Buffer.alloc(RANDOM_POOL_SIZE);
              }
              randomFillSync(randomPool, 0, RANDOM_POOL_SIZE);
              randomPoolPointer = 0;
            }
            mask[0] = randomPool[randomPoolPointer++];
            mask[1] = randomPool[randomPoolPointer++];
            mask[2] = randomPool[randomPoolPointer++];
            mask[3] = randomPool[randomPoolPointer++];
          }
          skipMasking = (mask[0] | mask[1] | mask[2] | mask[3]) === 0;
          offset = 6;
        }
        let dataLength;
        if (typeof data === "string") {
          if ((!options.mask || skipMasking) && options[kByteLength] !== void 0) {
            dataLength = options[kByteLength];
          } else {
            data = Buffer.from(data);
            dataLength = data.length;
          }
        } else {
          dataLength = data.length;
          merge = options.mask && options.readOnly && !skipMasking;
        }
        let payloadLength = dataLength;
        if (dataLength >= 65536) {
          offset += 8;
          payloadLength = 127;
        } else if (dataLength > 125) {
          offset += 2;
          payloadLength = 126;
        }
        const target = Buffer.allocUnsafe(merge ? dataLength + offset : offset);
        target[0] = options.fin ? options.opcode | 128 : options.opcode;
        if (options.rsv1) target[0] |= 64;
        target[1] = payloadLength;
        if (payloadLength === 126) {
          target.writeUInt16BE(dataLength, 2);
        } else if (payloadLength === 127) {
          target[2] = target[3] = 0;
          target.writeUIntBE(dataLength, 4, 6);
        }
        if (!options.mask) {
          return dataLength ? [target, data] : [target];
        }
        target[1] |= 128;
        target[offset - 4] = mask[0];
        target[offset - 3] = mask[1];
        target[offset - 2] = mask[2];
        target[offset - 1] = mask[3];
        if (!dataLength) return [target];
        if (skipMasking) return [target, data];
        if (merge) {
          applyMask(data, mask, target, offset, dataLength);
          return [target];
        }
        applyMask(data, mask, data, 0, dataLength);
        return [target, data];
      }
      /**
       * Sends a close message to the other peer.
       *
       * @param {Number} [code] The status code component of the body
       * @param {(String|Buffer)} [data] The message component of the body
       * @param {Boolean} [mask=false] Specifies whether or not to mask the message
       * @param {Function} [cb] Callback
       * @public
       */
      close(code, data, mask, cb) {
        let buf;
        if (code === void 0) {
          buf = EMPTY_BUFFER;
        } else if (typeof code !== "number" || !isValidStatusCode(code)) {
          throw new TypeError("First argument must be a valid error code number");
        } else if (data === void 0 || !data.length) {
          buf = Buffer.allocUnsafe(2);
          buf.writeUInt16BE(code, 0);
        } else {
          const length = Buffer.byteLength(data);
          if (length > 123) {
            throw new RangeError("The message must not be greater than 123 bytes");
          }
          buf = Buffer.allocUnsafe(2 + length);
          buf.writeUInt16BE(code, 0);
          if (typeof data === "string") {
            buf.write(data, 2);
          } else if (isUint8Array(data)) {
            buf.set(data, 2);
          } else {
            throw new TypeError("Second argument must be a string or a Uint8Array");
          }
        }
        const options = {
          [kByteLength]: buf.length,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 8,
          readOnly: false,
          rsv1: false
        };
        if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, buf, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(buf, options), cb);
        }
      }
      /**
       * Sends a ping message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
      ping(data, mask, cb) {
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (byteLength > 125) {
          throw new RangeError("The data size must not be greater than 125 bytes");
        }
        const options = {
          [kByteLength]: byteLength,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 9,
          readOnly,
          rsv1: false
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, false, options, cb]);
          } else {
            this.getBlobData(data, false, options, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a pong message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
      pong(data, mask, cb) {
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (byteLength > 125) {
          throw new RangeError("The data size must not be greater than 125 bytes");
        }
        const options = {
          [kByteLength]: byteLength,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 10,
          readOnly,
          rsv1: false
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, false, options, cb]);
          } else {
            this.getBlobData(data, false, options, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a data message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Object} options Options object
       * @param {Boolean} [options.binary=false] Specifies whether `data` is binary
       *     or text
       * @param {Boolean} [options.compress=false] Specifies whether or not to
       *     compress `data`
       * @param {Boolean} [options.fin=false] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Function} [cb] Callback
       * @public
       */
      send(data, options, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        let opcode = options.binary ? 2 : 1;
        let rsv1 = options.compress;
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (this._firstFragment) {
          this._firstFragment = false;
          if (rsv1 && perMessageDeflate && perMessageDeflate.params[perMessageDeflate._isServer ? "server_no_context_takeover" : "client_no_context_takeover"]) {
            rsv1 = byteLength >= perMessageDeflate._threshold;
          }
          this._compress = rsv1;
        } else {
          rsv1 = false;
          opcode = 0;
        }
        if (options.fin) this._firstFragment = true;
        const opts = {
          [kByteLength]: byteLength,
          fin: options.fin,
          generateMask: this._generateMask,
          mask: options.mask,
          maskBuffer: this._maskBuffer,
          opcode,
          readOnly,
          rsv1
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, this._compress, opts, cb]);
          } else {
            this.getBlobData(data, this._compress, opts, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, this._compress, opts, cb]);
        } else {
          this.dispatch(data, this._compress, opts, cb);
        }
      }
      /**
       * Gets the contents of a blob as binary data.
       *
       * @param {Blob} blob The blob
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     the data
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      getBlobData(blob, compress, options, cb) {
        this._bufferedBytes += options[kByteLength];
        this._state = GET_BLOB_DATA;
        blob.arrayBuffer().then((arrayBuffer) => {
          if (this._socket.destroyed) {
            const err = new Error(
              "The socket was closed while the blob was being read"
            );
            process.nextTick(callCallbacks, this, err, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          const data = toBuffer(arrayBuffer);
          if (!compress) {
            this._state = DEFAULT;
            this.sendFrame(_Sender.frame(data, options), cb);
            this.dequeue();
          } else {
            this.dispatch(data, compress, options, cb);
          }
        }).catch((err) => {
          process.nextTick(onError, this, err, cb);
        });
      }
      /**
       * Dispatches a message.
       *
       * @param {(Buffer|String)} data The message to send
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     `data`
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      dispatch(data, compress, options, cb) {
        if (!compress) {
          this.sendFrame(_Sender.frame(data, options), cb);
          return;
        }
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        this._bufferedBytes += options[kByteLength];
        this._state = DEFLATING;
        perMessageDeflate.compress(data, options.fin, (_, buf) => {
          if (this._socket.destroyed) {
            const err = new Error(
              "The socket was closed while data was being compressed"
            );
            callCallbacks(this, err, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          this._state = DEFAULT;
          options.readOnly = false;
          this.sendFrame(_Sender.frame(buf, options), cb);
          this.dequeue();
        });
      }
      /**
       * Executes queued send operations.
       *
       * @private
       */
      dequeue() {
        while (this._state === DEFAULT && this._queue.length) {
          const params = this._queue.shift();
          this._bufferedBytes -= params[3][kByteLength];
          Reflect.apply(params[0], this, params.slice(1));
        }
      }
      /**
       * Enqueues a send operation.
       *
       * @param {Array} params Send operation parameters.
       * @private
       */
      enqueue(params) {
        this._bufferedBytes += params[3][kByteLength];
        this._queue.push(params);
      }
      /**
       * Sends a frame.
       *
       * @param {(Buffer | String)[]} list The frame to send
       * @param {Function} [cb] Callback
       * @private
       */
      sendFrame(list, cb) {
        if (list.length === 2) {
          this._socket.cork();
          this._socket.write(list[0]);
          this._socket.write(list[1], cb);
          this._socket.uncork();
        } else {
          this._socket.write(list[0], cb);
        }
      }
    };
    module2.exports = Sender2;
    function callCallbacks(sender, err, cb) {
      if (typeof cb === "function") cb(err);
      for (let i = 0; i < sender._queue.length; i++) {
        const params = sender._queue[i];
        const callback = params[params.length - 1];
        if (typeof callback === "function") callback(err);
      }
    }
    function onError(sender, err, cb) {
      callCallbacks(sender, err, cb);
      sender.onerror(err);
    }
  }
});

// node_modules/ws/lib/event-target.js
var require_event_target = __commonJS({
  "node_modules/ws/lib/event-target.js"(exports2, module2) {
    "use strict";
    var { kForOnEventAttribute, kListener } = require_constants();
    var kCode = Symbol("kCode");
    var kData = Symbol("kData");
    var kError = Symbol("kError");
    var kMessage = Symbol("kMessage");
    var kReason = Symbol("kReason");
    var kTarget = Symbol("kTarget");
    var kType = Symbol("kType");
    var kWasClean = Symbol("kWasClean");
    var Event = class {
      /**
       * Create a new `Event`.
       *
       * @param {String} type The name of the event
       * @throws {TypeError} If the `type` argument is not specified
       */
      constructor(type) {
        this[kTarget] = null;
        this[kType] = type;
      }
      /**
       * @type {*}
       */
      get target() {
        return this[kTarget];
      }
      /**
       * @type {String}
       */
      get type() {
        return this[kType];
      }
    };
    Object.defineProperty(Event.prototype, "target", { enumerable: true });
    Object.defineProperty(Event.prototype, "type", { enumerable: true });
    var CloseEvent = class extends Event {
      /**
       * Create a new `CloseEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {Number} [options.code=0] The status code explaining why the
       *     connection was closed
       * @param {String} [options.reason=''] A human-readable string explaining why
       *     the connection was closed
       * @param {Boolean} [options.wasClean=false] Indicates whether or not the
       *     connection was cleanly closed
       */
      constructor(type, options = {}) {
        super(type);
        this[kCode] = options.code === void 0 ? 0 : options.code;
        this[kReason] = options.reason === void 0 ? "" : options.reason;
        this[kWasClean] = options.wasClean === void 0 ? false : options.wasClean;
      }
      /**
       * @type {Number}
       */
      get code() {
        return this[kCode];
      }
      /**
       * @type {String}
       */
      get reason() {
        return this[kReason];
      }
      /**
       * @type {Boolean}
       */
      get wasClean() {
        return this[kWasClean];
      }
    };
    Object.defineProperty(CloseEvent.prototype, "code", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "reason", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "wasClean", { enumerable: true });
    var ErrorEvent = class extends Event {
      /**
       * Create a new `ErrorEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.error=null] The error that generated this event
       * @param {String} [options.message=''] The error message
       */
      constructor(type, options = {}) {
        super(type);
        this[kError] = options.error === void 0 ? null : options.error;
        this[kMessage] = options.message === void 0 ? "" : options.message;
      }
      /**
       * @type {*}
       */
      get error() {
        return this[kError];
      }
      /**
       * @type {String}
       */
      get message() {
        return this[kMessage];
      }
    };
    Object.defineProperty(ErrorEvent.prototype, "error", { enumerable: true });
    Object.defineProperty(ErrorEvent.prototype, "message", { enumerable: true });
    var MessageEvent = class extends Event {
      /**
       * Create a new `MessageEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.data=null] The message content
       */
      constructor(type, options = {}) {
        super(type);
        this[kData] = options.data === void 0 ? null : options.data;
      }
      /**
       * @type {*}
       */
      get data() {
        return this[kData];
      }
    };
    Object.defineProperty(MessageEvent.prototype, "data", { enumerable: true });
    var EventTarget = {
      /**
       * Register an event listener.
       *
       * @param {String} type A string representing the event type to listen for
       * @param {(Function|Object)} handler The listener to add
       * @param {Object} [options] An options object specifies characteristics about
       *     the event listener
       * @param {Boolean} [options.once=false] A `Boolean` indicating that the
       *     listener should be invoked at most once after being added. If `true`,
       *     the listener would be automatically removed when invoked.
       * @public
       */
      addEventListener(type, handler, options = {}) {
        for (const listener of this.listeners(type)) {
          if (!options[kForOnEventAttribute] && listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            return;
          }
        }
        let wrapper;
        if (type === "message") {
          wrapper = function onMessage(data, isBinary) {
            const event = new MessageEvent("message", {
              data: isBinary ? data : data.toString()
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "close") {
          wrapper = function onClose(code, message) {
            const event = new CloseEvent("close", {
              code,
              reason: message.toString(),
              wasClean: this._closeFrameReceived && this._closeFrameSent
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "error") {
          wrapper = function onError(error) {
            const event = new ErrorEvent("error", {
              error,
              message: error.message
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "open") {
          wrapper = function onOpen() {
            const event = new Event("open");
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else {
          return;
        }
        wrapper[kForOnEventAttribute] = !!options[kForOnEventAttribute];
        wrapper[kListener] = handler;
        if (options.once) {
          this.once(type, wrapper);
        } else {
          this.on(type, wrapper);
        }
      },
      /**
       * Remove an event listener.
       *
       * @param {String} type A string representing the event type to remove
       * @param {(Function|Object)} handler The listener to remove
       * @public
       */
      removeEventListener(type, handler) {
        for (const listener of this.listeners(type)) {
          if (listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            this.removeListener(type, listener);
            break;
          }
        }
      }
    };
    module2.exports = {
      CloseEvent,
      ErrorEvent,
      Event,
      EventTarget,
      MessageEvent
    };
    function callListener(listener, thisArg, event) {
      if (typeof listener === "object" && listener.handleEvent) {
        listener.handleEvent.call(listener, event);
      } else {
        listener.call(thisArg, event);
      }
    }
  }
});

// node_modules/ws/lib/extension.js
var require_extension = __commonJS({
  "node_modules/ws/lib/extension.js"(exports2, module2) {
    "use strict";
    var { tokenChars } = require_validation();
    function push(dest, name, elem) {
      if (dest[name] === void 0) dest[name] = [elem];
      else dest[name].push(elem);
    }
    function parse(header) {
      const offers = /* @__PURE__ */ Object.create(null);
      let params = /* @__PURE__ */ Object.create(null);
      let mustUnescape = false;
      let isEscaping = false;
      let inQuotes = false;
      let extensionName;
      let paramName;
      let start = -1;
      let code = -1;
      let end = -1;
      let i = 0;
      for (; i < header.length; i++) {
        code = header.charCodeAt(i);
        if (extensionName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (i !== 0 && (code === 32 || code === 9)) {
            if (end === -1 && start !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            const name = header.slice(start, end);
            if (code === 44) {
              push(offers, name, params);
              params = /* @__PURE__ */ Object.create(null);
            } else {
              extensionName = name;
            }
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else if (paramName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (code === 32 || code === 9) {
            if (end === -1 && start !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            push(params, header.slice(start, end), true);
            if (code === 44) {
              push(offers, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            start = end = -1;
          } else if (code === 61 && start !== -1 && end === -1) {
            paramName = header.slice(start, i);
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else {
          if (isEscaping) {
            if (tokenChars[code] !== 1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (start === -1) start = i;
            else if (!mustUnescape) mustUnescape = true;
            isEscaping = false;
          } else if (inQuotes) {
            if (tokenChars[code] === 1) {
              if (start === -1) start = i;
            } else if (code === 34 && start !== -1) {
              inQuotes = false;
              end = i;
            } else if (code === 92) {
              isEscaping = true;
            } else {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
          } else if (code === 34 && header.charCodeAt(i - 1) === 61) {
            inQuotes = true;
          } else if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (start !== -1 && (code === 32 || code === 9)) {
            if (end === -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            let value = header.slice(start, end);
            if (mustUnescape) {
              value = value.replace(/\\/g, "");
              mustUnescape = false;
            }
            push(params, paramName, value);
            if (code === 44) {
              push(offers, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            paramName = void 0;
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        }
      }
      if (start === -1 || inQuotes || code === 32 || code === 9) {
        throw new SyntaxError("Unexpected end of input");
      }
      if (end === -1) end = i;
      const token = header.slice(start, end);
      if (extensionName === void 0) {
        push(offers, token, params);
      } else {
        if (paramName === void 0) {
          push(params, token, true);
        } else if (mustUnescape) {
          push(params, paramName, token.replace(/\\/g, ""));
        } else {
          push(params, paramName, token);
        }
        push(offers, extensionName, params);
      }
      return offers;
    }
    function format(extensions) {
      return Object.keys(extensions).map((extension2) => {
        let configurations = extensions[extension2];
        if (!Array.isArray(configurations)) configurations = [configurations];
        return configurations.map((params) => {
          return [extension2].concat(
            Object.keys(params).map((k) => {
              let values = params[k];
              if (!Array.isArray(values)) values = [values];
              return values.map((v) => v === true ? k : `${k}=${v}`).join("; ");
            })
          ).join("; ");
        }).join(", ");
      }).join(", ");
    }
    module2.exports = { format, parse };
  }
});

// node_modules/ws/lib/websocket.js
var require_websocket = __commonJS({
  "node_modules/ws/lib/websocket.js"(exports2, module2) {
    "use strict";
    var EventEmitter = require("events");
    var https = require("https");
    var http = require("http");
    var net = require("net");
    var querystring = require("querystring");
    var tls = require("tls");
    var { randomBytes, createHash } = require("crypto");
    var { Duplex, Readable } = require("stream");
    var { URL } = require("url");
    var PerMessageDeflate2 = require_permessage_deflate();
    var Receiver2 = require_receiver();
    var Sender2 = require_sender();
    var { isBlob } = require_validation();
    var {
      BINARY_TYPES,
      CLOSE_TIMEOUT,
      EMPTY_BUFFER,
      GUID,
      kForOnEventAttribute,
      kListener,
      kStatusCode,
      kWebSocket,
      NOOP
    } = require_constants();
    var {
      EventTarget: { addEventListener, removeEventListener }
    } = require_event_target();
    var { format, parse } = require_extension();
    var { toBuffer } = require_buffer_util();
    var kAborted = Symbol("kAborted");
    var protocolVersions = [8, 13];
    var readyStates = ["CONNECTING", "OPEN", "CLOSING", "CLOSED"];
    var subprotocolRegex = /^[!#$%&'*+\-.0-9A-Z^_`|a-z~]+$/;
    var WebSocket2 = class _WebSocket extends EventEmitter {
      /**
       * Create a new `WebSocket`.
       *
       * @param {(String|URL)} address The URL to which to connect
       * @param {(String|String[])} [protocols] The subprotocols
       * @param {Object} [options] Connection options
       */
      constructor(address, protocols, options) {
        super();
        this._binaryType = BINARY_TYPES[0];
        this._closeCode = 1006;
        this._closeFrameReceived = false;
        this._closeFrameSent = false;
        this._closeMessage = EMPTY_BUFFER;
        this._closeTimer = null;
        this._errorEmitted = false;
        this._extensions = {};
        this._paused = false;
        this._protocol = "";
        this._readyState = _WebSocket.CONNECTING;
        this._receiver = null;
        this._sender = null;
        this._socket = null;
        if (address !== null) {
          this._bufferedAmount = 0;
          this._isServer = false;
          this._redirects = 0;
          if (protocols === void 0) {
            if (!options || options.protocols === void 0) {
              protocols = [];
            } else if (Array.isArray(options.protocols)) {
              protocols = options.protocols;
            } else {
              protocols = [options.protocols];
            }
          } else if (!Array.isArray(protocols)) {
            if (typeof protocols === "object" && protocols !== null) {
              options = protocols;
              if (options.protocols === void 0) {
                protocols = [];
              } else if (Array.isArray(options.protocols)) {
                protocols = options.protocols;
              } else {
                protocols = [options.protocols];
              }
            } else {
              protocols = [protocols];
            }
          }
          options = initAsClient(this, address, protocols, options);
        } else {
          this._isServer = true;
        }
        if (options.autoPong) {
          this._autoPong = true;
          this._autoPongComplete = () => autoPongComplete(this);
          this._pendingAutoPongs = 0;
          this._maxPendingAutoPongs = options.maxPendingAutoPongs | 0;
        }
        this._closeTimeout = options.closeTimeout;
      }
      /**
       * For historical reasons, the custom "nodebuffer" type is used by the default
       * instead of "blob".
       *
       * @type {String}
       */
      get binaryType() {
        return this._binaryType;
      }
      set binaryType(type) {
        if (!BINARY_TYPES.includes(type)) return;
        this._binaryType = type;
        if (this._receiver) this._receiver._binaryType = type;
      }
      /**
       * @type {Number}
       */
      get bufferedAmount() {
        if (!this._socket) return this._bufferedAmount;
        return this._socket._writableState.length + this._sender._bufferedBytes;
      }
      /**
       * @type {String}
       */
      get extensions() {
        return Object.keys(this._extensions).join();
      }
      /**
       * @type {Boolean}
       */
      get isPaused() {
        return this._paused;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onclose() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onerror() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onopen() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onmessage() {
        return null;
      }
      /**
       * @type {String}
       */
      get protocol() {
        return this._protocol;
      }
      /**
       * @type {Number}
       */
      get readyState() {
        return this._readyState;
      }
      /**
       * @type {String}
       */
      get url() {
        return this._url;
      }
      /**
       * Set up the socket and the internal resources.
       *
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Object} options Options object
       * @param {Boolean} [options.allowSynchronousEvents=false] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Number} [options.maxBufferedChunks=0] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=0] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=0] The maximum allowed message size
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @private
       */
      setSocket(socket, head, options) {
        const receiver = new Receiver2({
          allowSynchronousEvents: options.allowSynchronousEvents,
          binaryType: this.binaryType,
          extensions: this._extensions,
          isServer: this._isServer,
          maxBufferedChunks: options.maxBufferedChunks,
          maxFragments: options.maxFragments,
          maxPayload: options.maxPayload,
          skipUTF8Validation: options.skipUTF8Validation
        });
        const sender = new Sender2(socket, this._extensions, options.generateMask);
        this._receiver = receiver;
        this._sender = sender;
        this._socket = socket;
        receiver[kWebSocket] = this;
        sender[kWebSocket] = this;
        socket[kWebSocket] = this;
        receiver.on("conclude", receiverOnConclude);
        receiver.on("drain", receiverOnDrain);
        receiver.on("error", receiverOnError);
        receiver.on("message", receiverOnMessage);
        receiver.on("ping", receiverOnPing);
        receiver.on("pong", receiverOnPong);
        sender.onerror = senderOnError;
        if (socket.setTimeout) socket.setTimeout(0);
        if (socket.setNoDelay) socket.setNoDelay();
        if (head.length > 0) socket.unshift(head);
        socket.on("close", socketOnClose);
        socket.on("data", socketOnData);
        socket.on("end", socketOnEnd);
        socket.on("error", socketOnError);
        this._readyState = _WebSocket.OPEN;
        this.emit("open");
      }
      /**
       * Emit the `'close'` event.
       *
       * @private
       */
      emitClose() {
        if (!this._socket) {
          this._readyState = _WebSocket.CLOSED;
          this.emit("close", this._closeCode, this._closeMessage);
          return;
        }
        if (this._extensions[PerMessageDeflate2.extensionName]) {
          this._extensions[PerMessageDeflate2.extensionName].cleanup();
        }
        this._receiver.removeAllListeners();
        this._readyState = _WebSocket.CLOSED;
        this.emit("close", this._closeCode, this._closeMessage);
      }
      /**
       * Start a closing handshake.
       *
       *          +----------+   +-----------+   +----------+
       *     - - -|ws.close()|-->|close frame|-->|ws.close()|- - -
       *    |     +----------+   +-----------+   +----------+     |
       *          +----------+   +-----------+         |
       * CLOSING  |ws.close()|<--|close frame|<--+-----+       CLOSING
       *          +----------+   +-----------+   |
       *    |           |                        |   +---+        |
       *                +------------------------+-->|fin| - - - -
       *    |         +---+                      |   +---+
       *     - - - - -|fin|<---------------------+
       *              +---+
       *
       * @param {Number} [code] Status code explaining why the connection is closing
       * @param {(String|Buffer)} [data] The reason why the connection is
       *     closing
       * @public
       */
      close(code, data) {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this.readyState === _WebSocket.CLOSING) {
          if (this._closeFrameSent && (this._closeFrameReceived || this._receiver._writableState.errorEmitted)) {
            this._socket.end();
          }
          return;
        }
        this._sender.close(code, data, !this._isServer, (err) => {
          if (err) return;
          this._closeFrameSent = true;
          if (this._closeFrameReceived || this._receiver._writableState.errorEmitted) {
            this._socket.end();
          }
        });
        this._readyState = _WebSocket.CLOSING;
        setCloseTimer(this);
      }
      /**
       * Pause the socket.
       *
       * @public
       */
      pause() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = true;
        this._socket.pause();
      }
      /**
       * Send a ping.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the ping is sent
       * @public
       */
      ping(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.ping(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Send a pong.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the pong is sent
       * @public
       */
      pong(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.pong(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Resume the socket.
       *
       * @public
       */
      resume() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = false;
        if (!this._receiver._writableState.needDrain) this._socket.resume();
      }
      /**
       * Send a data message.
       *
       * @param {*} data The message to send
       * @param {Object} [options] Options object
       * @param {Boolean} [options.binary] Specifies whether `data` is binary or
       *     text
       * @param {Boolean} [options.compress] Specifies whether or not to compress
       *     `data`
       * @param {Boolean} [options.fin=true] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when data is written out
       * @public
       */
      send(data, options, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof options === "function") {
          cb = options;
          options = {};
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        const opts = {
          binary: typeof data !== "string",
          mask: !this._isServer,
          compress: true,
          fin: true,
          ...options
        };
        if (!this._extensions[PerMessageDeflate2.extensionName]) {
          opts.compress = false;
        }
        this._sender.send(data || EMPTY_BUFFER, opts, cb);
      }
      /**
       * Forcibly close the connection.
       *
       * @public
       */
      terminate() {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this._socket) {
          this._readyState = _WebSocket.CLOSING;
          this._socket.destroy();
        }
      }
    };
    Object.defineProperty(WebSocket2, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2.prototype, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2.prototype, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    [
      "binaryType",
      "bufferedAmount",
      "extensions",
      "isPaused",
      "protocol",
      "readyState",
      "url"
    ].forEach((property) => {
      Object.defineProperty(WebSocket2.prototype, property, { enumerable: true });
    });
    ["open", "error", "close", "message"].forEach((method) => {
      Object.defineProperty(WebSocket2.prototype, `on${method}`, {
        enumerable: true,
        get() {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) return listener[kListener];
          }
          return null;
        },
        set(handler) {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) {
              this.removeListener(method, listener);
              break;
            }
          }
          if (typeof handler !== "function") return;
          this.addEventListener(method, handler, {
            [kForOnEventAttribute]: true
          });
        }
      });
    });
    WebSocket2.prototype.addEventListener = addEventListener;
    WebSocket2.prototype.removeEventListener = removeEventListener;
    module2.exports = WebSocket2;
    function initAsClient(websocket, address, protocols, options) {
      const opts = {
        allowSynchronousEvents: true,
        autoPong: true,
        closeTimeout: CLOSE_TIMEOUT,
        protocolVersion: protocolVersions[1],
        maxBufferedChunks: 256 * 1024,
        maxFragments: 16 * 1024,
        maxPayload: 100 * 1024 * 1024,
        maxPendingAutoPongs: 60,
        skipUTF8Validation: false,
        perMessageDeflate: true,
        followRedirects: false,
        maxRedirects: 10,
        ...options,
        socketPath: void 0,
        hostname: void 0,
        protocol: void 0,
        protocols: void 0,
        timeout: void 0,
        method: "GET",
        host: void 0,
        path: void 0,
        port: void 0
      };
      if (!protocolVersions.includes(opts.protocolVersion)) {
        throw new RangeError(
          `Unsupported protocol version: ${opts.protocolVersion} (supported versions: ${protocolVersions.join(", ")})`
        );
      }
      let parsedUrl;
      if (address instanceof URL) {
        parsedUrl = address;
      } else {
        try {
          parsedUrl = new URL(address);
        } catch {
          throw new SyntaxError(`Invalid URL: ${address}`);
        }
      }
      if (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") {
        parsedUrl = new URL(parsedUrl);
        parsedUrl.protocol = parsedUrl.protocol === "http:" ? "ws:" : "wss:";
      }
      websocket._url = parsedUrl.href;
      const isSecure = parsedUrl.protocol === "wss:";
      const isIpcUrl = parsedUrl.protocol === "ws+unix:";
      let invalidUrlMessage;
      if (parsedUrl.protocol !== "ws:" && !isSecure && !isIpcUrl) {
        invalidUrlMessage = `The URL's protocol must be one of "ws:", "wss:", "http:", "https:", or "ws+unix:"`;
      } else if (isIpcUrl && !parsedUrl.pathname) {
        invalidUrlMessage = "The URL's pathname is empty";
      } else if (parsedUrl.hash) {
        invalidUrlMessage = "The URL contains a fragment identifier";
      }
      if (invalidUrlMessage) {
        const err = new SyntaxError(invalidUrlMessage);
        if (websocket._redirects === 0) {
          throw err;
        } else {
          emitErrorAndClose(websocket, err);
          return;
        }
      }
      const defaultPort = isSecure ? 443 : 80;
      const key = randomBytes(16).toString("base64");
      const request = isSecure ? https.request : http.request;
      const protocolSet = /* @__PURE__ */ new Set();
      let perMessageDeflate;
      opts.createConnection = opts.createConnection || (isSecure ? tlsConnect : netConnect);
      opts.defaultPort = opts.defaultPort || defaultPort;
      opts.port = parsedUrl.port || defaultPort;
      opts.host = parsedUrl.hostname.startsWith("[") ? parsedUrl.hostname.slice(1, -1) : parsedUrl.hostname;
      opts.headers = {
        ...opts.headers,
        "Sec-WebSocket-Version": opts.protocolVersion,
        "Sec-WebSocket-Key": key,
        Connection: "Upgrade",
        Upgrade: "websocket"
      };
      opts.path = parsedUrl.pathname + parsedUrl.search;
      opts.timeout = opts.handshakeTimeout;
      if (opts.perMessageDeflate) {
        perMessageDeflate = new PerMessageDeflate2({
          ...opts.perMessageDeflate,
          isServer: false,
          maxPayload: opts.maxPayload
        });
        opts.headers["Sec-WebSocket-Extensions"] = format({
          [PerMessageDeflate2.extensionName]: perMessageDeflate.offer()
        });
      }
      if (protocols.length) {
        for (const protocol of protocols) {
          if (typeof protocol !== "string" || !subprotocolRegex.test(protocol) || protocolSet.has(protocol)) {
            throw new SyntaxError(
              "An invalid or duplicated subprotocol was specified"
            );
          }
          protocolSet.add(protocol);
        }
        opts.headers["Sec-WebSocket-Protocol"] = protocols.join(",");
      }
      if (opts.origin) {
        if (opts.protocolVersion < 13) {
          opts.headers["Sec-WebSocket-Origin"] = opts.origin;
        } else {
          opts.headers.Origin = opts.origin;
        }
      }
      if (parsedUrl.username || parsedUrl.password) {
        const username = querystring.unescape(parsedUrl.username);
        const password = querystring.unescape(parsedUrl.password);
        opts.auth = `${username}:${password}`;
      }
      if (isIpcUrl) {
        const i = opts.path.indexOf(":");
        if (i === -1) {
          opts.socketPath = opts.path;
          opts.path = "";
        } else {
          opts.socketPath = opts.path.slice(0, i);
          opts.path = opts.path.slice(i + 1);
        }
      }
      let req;
      if (opts.followRedirects) {
        if (websocket._redirects === 0) {
          websocket._originalIpc = isIpcUrl;
          websocket._originalSecure = isSecure;
          websocket._originalHostOrSocketPath = isIpcUrl ? opts.socketPath : parsedUrl.host;
          const headers = options && options.headers;
          options = { ...options, headers: {} };
          if (headers) {
            for (const [key2, value] of Object.entries(headers)) {
              options.headers[key2.toLowerCase()] = value;
            }
          }
        } else if (websocket.listenerCount("redirect") === 0) {
          const isSameHost = isIpcUrl ? websocket._originalIpc ? opts.socketPath === websocket._originalHostOrSocketPath : false : websocket._originalIpc ? false : parsedUrl.host === websocket._originalHostOrSocketPath;
          if (!isSameHost || websocket._originalSecure && !isSecure) {
            delete opts.headers.authorization;
            delete opts.headers.cookie;
            if (!isSameHost) delete opts.headers.host;
            opts.auth = void 0;
          }
        }
        if (opts.auth && !options.headers.authorization) {
          options.headers.authorization = "Basic " + Buffer.from(opts.auth).toString("base64");
        }
        try {
          req = websocket._req = request(opts);
        } catch (err) {
          if (websocket._redirects === 0) throw err;
          emitErrorAndClose(websocket, err);
          return;
        }
        if (websocket._redirects) {
          websocket.emit("redirect", websocket.url, req);
        }
      } else {
        req = websocket._req = request(opts);
      }
      if (opts.timeout) {
        req.on("timeout", () => {
          abortHandshake(websocket, req, "Opening handshake has timed out");
        });
      }
      req.on("error", (err) => {
        if (req === null || req[kAborted]) return;
        req = websocket._req = null;
        emitErrorAndClose(websocket, err);
      });
      req.on("information", (info) => {
        if (req[kAborted]) return;
        abortHandshake(
          websocket,
          req,
          `Unexpected server response: ${info.statusCode}`
        );
      });
      req.on("response", (res) => {
        if (req[kAborted]) return;
        const location = res.headers.location;
        const statusCode = res.statusCode;
        if (location && opts.followRedirects && statusCode >= 300 && statusCode < 400) {
          if (++websocket._redirects > opts.maxRedirects) {
            abortHandshake(websocket, req, "Maximum redirects exceeded");
            return;
          }
          req.abort();
          let addr;
          try {
            addr = new URL(location, address);
          } catch (e) {
            const err = new SyntaxError(`Invalid URL: ${location}`);
            emitErrorAndClose(websocket, err);
            return;
          }
          initAsClient(websocket, addr, protocols, options);
        } else if (!websocket.emit("unexpected-response", req, res)) {
          abortHandshake(
            websocket,
            req,
            `Unexpected server response: ${res.statusCode}`
          );
        }
      });
      req.on("upgrade", (res, socket, head) => {
        if (req[kAborted]) return;
        websocket.emit("upgrade", res);
        if (websocket.readyState !== WebSocket2.CONNECTING) return;
        req = websocket._req = null;
        const upgrade = res.headers.upgrade;
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          abortHandshake(websocket, socket, "Invalid Upgrade header");
          return;
        }
        const digest = createHash("sha1").update(key + GUID).digest("base64");
        if (res.headers["sec-websocket-accept"] !== digest) {
          abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Accept header");
          return;
        }
        const serverProt = res.headers["sec-websocket-protocol"];
        let protError;
        if (serverProt !== void 0) {
          if (!protocolSet.size) {
            protError = "Server sent a subprotocol but none was requested";
          } else if (!protocolSet.has(serverProt)) {
            protError = "Server sent an invalid subprotocol";
          }
        } else if (protocolSet.size) {
          protError = "Server sent no subprotocol";
        }
        if (protError) {
          abortHandshake(websocket, socket, protError);
          return;
        }
        if (serverProt) websocket._protocol = serverProt;
        const secWebSocketExtensions = res.headers["sec-websocket-extensions"];
        if (secWebSocketExtensions !== void 0) {
          if (!perMessageDeflate) {
            const message = "Server sent a Sec-WebSocket-Extensions header but no extension was requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          let extensions;
          try {
            extensions = parse(secWebSocketExtensions);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          const extensionNames = Object.keys(extensions);
          if (extensionNames.length !== 1 || extensionNames[0] !== PerMessageDeflate2.extensionName) {
            const message = "Server indicated an extension that was not requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          try {
            perMessageDeflate.accept(extensions[PerMessageDeflate2.extensionName]);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          websocket._extensions[PerMessageDeflate2.extensionName] = perMessageDeflate;
        }
        websocket.setSocket(socket, head, {
          allowSynchronousEvents: opts.allowSynchronousEvents,
          generateMask: opts.generateMask,
          maxBufferedChunks: opts.maxBufferedChunks,
          maxFragments: opts.maxFragments,
          maxPayload: opts.maxPayload,
          skipUTF8Validation: opts.skipUTF8Validation
        });
      });
      if (opts.finishRequest) {
        opts.finishRequest(req, websocket);
      } else {
        req.end();
      }
      return opts;
    }
    function emitErrorAndClose(websocket, err) {
      websocket._readyState = WebSocket2.CLOSING;
      websocket._errorEmitted = true;
      websocket.emit("error", err);
      websocket.emitClose();
    }
    function netConnect(options) {
      options.path = options.socketPath;
      return net.connect(options);
    }
    function tlsConnect(options) {
      options.path = void 0;
      if (!options.servername && options.servername !== "") {
        options.servername = net.isIP(options.host) ? "" : options.host;
      }
      return tls.connect(options);
    }
    function abortHandshake(websocket, stream, message) {
      websocket._readyState = WebSocket2.CLOSING;
      const err = new Error(message);
      Error.captureStackTrace(err, abortHandshake);
      if (stream.setHeader) {
        stream[kAborted] = true;
        stream.abort();
        if (stream.socket && !stream.socket.destroyed) {
          stream.socket.destroy();
        }
        process.nextTick(emitErrorAndClose, websocket, err);
      } else {
        stream.destroy(err);
        stream.once("error", websocket.emit.bind(websocket, "error"));
        stream.once("close", websocket.emitClose.bind(websocket));
      }
    }
    function sendAfterClose(websocket, data, cb) {
      if (data) {
        const length = isBlob(data) ? data.size : toBuffer(data).length;
        if (websocket._socket) websocket._sender._bufferedBytes += length;
        else websocket._bufferedAmount += length;
      }
      if (cb) {
        const err = new Error(
          `WebSocket is not open: readyState ${websocket.readyState} (${readyStates[websocket.readyState]})`
        );
        process.nextTick(cb, err);
      }
    }
    function receiverOnConclude(code, reason) {
      const websocket = this[kWebSocket];
      websocket._closeFrameReceived = true;
      websocket._closeCode = code;
      if (reason.length === 0) {
        websocket._closeMessage = EMPTY_BUFFER;
      } else {
        websocket._closeMessage = Buffer.allocUnsafeSlow(reason.length);
        websocket._closeMessage.set(reason);
      }
      if (websocket._socket[kWebSocket] === void 0) return;
      websocket._socket.removeListener("data", socketOnData);
      process.nextTick(resume, websocket._socket);
      if (code === 1005) websocket.close();
      else websocket.close(code, reason);
    }
    function receiverOnDrain() {
      const websocket = this[kWebSocket];
      if (!websocket.isPaused) websocket._socket.resume();
    }
    function receiverOnError(err) {
      const websocket = this[kWebSocket];
      if (websocket._socket[kWebSocket] !== void 0) {
        websocket._socket.removeListener("data", socketOnData);
        process.nextTick(resume, websocket._socket);
        websocket.close(err[kStatusCode]);
      }
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err);
      }
    }
    function receiverOnFinish() {
      this[kWebSocket].emitClose();
    }
    function receiverOnMessage(data, isBinary) {
      this[kWebSocket].emit("message", data, isBinary);
    }
    function receiverOnPing(data) {
      const websocket = this[kWebSocket];
      if (websocket._autoPong && websocket.readyState === WebSocket2.OPEN) {
        if (websocket._maxPendingAutoPongs > 0 && websocket._pendingAutoPongs >= websocket._maxPendingAutoPongs) {
          websocket.terminate();
        } else {
          websocket._pendingAutoPongs++;
          websocket.pong(data, !this._isServer, websocket._autoPongComplete);
        }
      }
      websocket.emit("ping", data);
    }
    function autoPongComplete(websocket) {
      websocket._pendingAutoPongs--;
    }
    function receiverOnPong(data) {
      this[kWebSocket].emit("pong", data);
    }
    function resume(stream) {
      stream.resume();
    }
    function senderOnError(err) {
      const websocket = this[kWebSocket];
      if (websocket.readyState === WebSocket2.CLOSED) return;
      if (websocket.readyState === WebSocket2.OPEN) {
        websocket._readyState = WebSocket2.CLOSING;
        setCloseTimer(websocket);
      }
      this._socket.end();
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err);
      }
    }
    function setCloseTimer(websocket) {
      websocket._closeTimer = setTimeout(
        websocket._socket.destroy.bind(websocket._socket),
        websocket._closeTimeout
      );
    }
    function socketOnClose() {
      const websocket = this[kWebSocket];
      this.removeListener("close", socketOnClose);
      this.removeListener("data", socketOnData);
      this.removeListener("end", socketOnEnd);
      websocket._readyState = WebSocket2.CLOSING;
      if (!this._readableState.endEmitted && !websocket._closeFrameReceived && !websocket._receiver._writableState.errorEmitted && this._readableState.length !== 0) {
        const chunk = this.read(this._readableState.length);
        websocket._receiver.write(chunk);
      }
      websocket._receiver.end();
      this[kWebSocket] = void 0;
      clearTimeout(websocket._closeTimer);
      if (websocket._receiver._writableState.finished || websocket._receiver._writableState.errorEmitted) {
        websocket.emitClose();
      } else {
        websocket._receiver.on("error", receiverOnFinish);
        websocket._receiver.on("finish", receiverOnFinish);
      }
    }
    function socketOnData(chunk) {
      if (!this[kWebSocket]._receiver.write(chunk)) {
        this.pause();
      }
    }
    function socketOnEnd() {
      const websocket = this[kWebSocket];
      websocket._readyState = WebSocket2.CLOSING;
      websocket._receiver.end();
      this.end();
    }
    function socketOnError() {
      const websocket = this[kWebSocket];
      this.removeListener("error", socketOnError);
      this.on("error", NOOP);
      if (websocket) {
        websocket._readyState = WebSocket2.CLOSING;
        this.destroy();
      }
    }
  }
});

// node_modules/ws/lib/stream.js
var require_stream = __commonJS({
  "node_modules/ws/lib/stream.js"(exports2, module2) {
    "use strict";
    var WebSocket2 = require_websocket();
    var { Duplex } = require("stream");
    function emitClose(stream) {
      stream.emit("close");
    }
    function duplexOnEnd() {
      if (!this.destroyed && this._writableState.finished) {
        this.destroy();
      }
    }
    function duplexOnError(err) {
      this.removeListener("error", duplexOnError);
      this.destroy();
      if (this.listenerCount("error") === 0) {
        this.emit("error", err);
      }
    }
    function createWebSocketStream2(ws, options) {
      let terminateOnDestroy = true;
      const duplex = new Duplex({
        ...options,
        autoDestroy: false,
        emitClose: false,
        objectMode: false,
        writableObjectMode: false
      });
      ws.on("message", function message(msg, isBinary) {
        const data = !isBinary && duplex._readableState.objectMode ? msg.toString() : msg;
        if (!duplex.push(data)) ws.pause();
      });
      ws.once("error", function error(err) {
        if (duplex.destroyed) return;
        terminateOnDestroy = false;
        duplex.destroy(err);
      });
      ws.once("close", function close() {
        if (duplex.destroyed) return;
        duplex.push(null);
      });
      duplex._destroy = function(err, callback) {
        if (ws.readyState === ws.CLOSED) {
          callback(err);
          process.nextTick(emitClose, duplex);
          return;
        }
        let called = false;
        ws.once("error", function error(err2) {
          called = true;
          callback(err2);
        });
        ws.once("close", function close() {
          if (!called) callback(err);
          process.nextTick(emitClose, duplex);
        });
        if (terminateOnDestroy) ws.terminate();
      };
      duplex._final = function(callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open() {
            duplex._final(callback);
          });
          return;
        }
        if (ws._socket === null) return;
        if (ws._socket._writableState.finished) {
          callback();
          if (duplex._readableState.endEmitted) duplex.destroy();
        } else {
          ws._socket.once("finish", function finish2() {
            callback();
          });
          ws.close();
        }
      };
      duplex._read = function() {
        if (ws.isPaused) ws.resume();
      };
      duplex._write = function(chunk, encoding, callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open() {
            duplex._write(chunk, encoding, callback);
          });
          return;
        }
        ws.send(chunk, callback);
      };
      duplex.on("end", duplexOnEnd);
      duplex.on("error", duplexOnError);
      return duplex;
    }
    module2.exports = createWebSocketStream2;
  }
});

// node_modules/ws/lib/subprotocol.js
var require_subprotocol = __commonJS({
  "node_modules/ws/lib/subprotocol.js"(exports2, module2) {
    "use strict";
    var { tokenChars } = require_validation();
    function parse(header) {
      const protocols = /* @__PURE__ */ new Set();
      let start = -1;
      let end = -1;
      let i = 0;
      for (i; i < header.length; i++) {
        const code = header.charCodeAt(i);
        if (end === -1 && tokenChars[code] === 1) {
          if (start === -1) start = i;
        } else if (i !== 0 && (code === 32 || code === 9)) {
          if (end === -1 && start !== -1) end = i;
        } else if (code === 44) {
          if (start === -1) {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
          if (end === -1) end = i;
          const protocol2 = header.slice(start, end);
          if (protocols.has(protocol2)) {
            throw new SyntaxError(`The "${protocol2}" subprotocol is duplicated`);
          }
          protocols.add(protocol2);
          start = end = -1;
        } else {
          throw new SyntaxError(`Unexpected character at index ${i}`);
        }
      }
      if (start === -1 || end !== -1) {
        throw new SyntaxError("Unexpected end of input");
      }
      const protocol = header.slice(start, i);
      if (protocols.has(protocol)) {
        throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
      }
      protocols.add(protocol);
      return protocols;
    }
    module2.exports = { parse };
  }
});

// node_modules/ws/lib/websocket-server.js
var require_websocket_server = __commonJS({
  "node_modules/ws/lib/websocket-server.js"(exports2, module2) {
    "use strict";
    var EventEmitter = require("events");
    var http = require("http");
    var { Duplex } = require("stream");
    var { createHash } = require("crypto");
    var extension2 = require_extension();
    var PerMessageDeflate2 = require_permessage_deflate();
    var subprotocol2 = require_subprotocol();
    var WebSocket2 = require_websocket();
    var { CLOSE_TIMEOUT, GUID, kWebSocket } = require_constants();
    var keyRegex = /^[+/0-9A-Za-z]{22}==$/;
    var RUNNING = 0;
    var CLOSING = 1;
    var CLOSED = 2;
    var WebSocketServer2 = class extends EventEmitter {
      /**
       * Create a `WebSocketServer` instance.
       *
       * @param {Object} options Configuration options
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Boolean} [options.autoPong=true] Specifies whether or not to
       *     automatically send a pong in response to a ping
       * @param {Number} [options.backlog=511] The maximum length of the queue of
       *     pending connections
       * @param {Boolean} [options.clientTracking=true] Specifies whether or not to
       *     track clients
       * @param {Number} [options.closeTimeout=30000] Duration in milliseconds to
       *     wait for the closing handshake to finish after `websocket.close()` is
       *     called
       * @param {Function} [options.handleProtocols] A hook to handle protocols
       * @param {String} [options.host] The hostname where to bind the server
       * @param {Number} [options.maxBufferedChunks=262144] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=16384] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=104857600] The maximum allowed message
       *     size
       * @param {Number} [options.maxPendingAutoPongs=60] The maximum number of
       *     pending automatic pongs
       * @param {Boolean} [options.noServer=false] Enable no server mode
       * @param {String} [options.path] Accept only connections matching this path
       * @param {(Boolean|Object)} [options.perMessageDeflate=false] Enable/disable
       *     permessage-deflate
       * @param {Number} [options.port] The port where to bind the server
       * @param {(http.Server|https.Server)} [options.server] A pre-created HTTP/S
       *     server to use
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @param {Function} [options.verifyClient] A hook to reject connections
       * @param {Function} [options.WebSocket=WebSocket] Specifies the `WebSocket`
       *     class to use. It must be the `WebSocket` class or class that extends it
       * @param {Function} [callback] A listener for the `listening` event
       */
      constructor(options, callback) {
        super();
        options = {
          allowSynchronousEvents: true,
          autoPong: true,
          maxBufferedChunks: 256 * 1024,
          maxFragments: 16 * 1024,
          maxPayload: 100 * 1024 * 1024,
          maxPendingAutoPongs: 60,
          skipUTF8Validation: false,
          perMessageDeflate: false,
          handleProtocols: null,
          clientTracking: true,
          closeTimeout: CLOSE_TIMEOUT,
          verifyClient: null,
          noServer: false,
          backlog: null,
          // use default (511 as implemented in net.js)
          server: null,
          host: null,
          path: null,
          port: null,
          WebSocket: WebSocket2,
          ...options
        };
        if (options.port == null && !options.server && !options.noServer || options.port != null && (options.server || options.noServer) || options.server && options.noServer) {
          throw new TypeError(
            'One and only one of the "port", "server", or "noServer" options must be specified'
          );
        }
        if (options.port != null) {
          this._server = http.createServer((req, res) => {
            const body = http.STATUS_CODES[426];
            res.writeHead(426, {
              Connection: "Upgrade",
              "Content-Length": body.length,
              "Content-Type": "text/plain",
              Upgrade: "websocket"
            });
            res.end(body);
          });
          this._server.listen(
            options.port,
            options.host,
            options.backlog,
            callback
          );
        } else if (options.server) {
          this._server = options.server;
        }
        if (this._server) {
          const emitConnection = this.emit.bind(this, "connection");
          this._removeListeners = addListeners(this._server, {
            listening: this.emit.bind(this, "listening"),
            error: this.emit.bind(this, "error"),
            upgrade: (req, socket, head) => {
              this.handleUpgrade(req, socket, head, emitConnection);
            }
          });
        }
        if (options.perMessageDeflate === true) options.perMessageDeflate = {};
        if (options.clientTracking) {
          this.clients = /* @__PURE__ */ new Set();
          this._shouldEmitClose = false;
        }
        this.options = options;
        this._state = RUNNING;
      }
      /**
       * Returns the bound address, the address family name, and port of the server
       * as reported by the operating system if listening on an IP socket.
       * If the server is listening on a pipe or UNIX domain socket, the name is
       * returned as a string.
       *
       * @return {(Object|String|null)} The address of the server
       * @public
       */
      address() {
        if (this.options.noServer) {
          throw new Error('The server is operating in "noServer" mode');
        }
        if (!this._server) return null;
        return this._server.address();
      }
      /**
       * Stop the server from accepting new connections and emit the `'close'` event
       * when all existing connections are closed.
       *
       * @param {Function} [cb] A one-time listener for the `'close'` event
       * @public
       */
      close(cb) {
        if (this._state === CLOSED) {
          if (cb) {
            this.once("close", () => {
              cb(new Error("The server is not running"));
            });
          }
          process.nextTick(emitClose, this);
          return;
        }
        if (cb) this.once("close", cb);
        if (this._state === CLOSING) return;
        this._state = CLOSING;
        if (this.options.noServer || this.options.server) {
          if (this._server) {
            this._removeListeners();
            this._removeListeners = this._server = null;
          }
          if (this.clients) {
            if (!this.clients.size) {
              process.nextTick(emitClose, this);
            } else {
              this._shouldEmitClose = true;
            }
          } else {
            process.nextTick(emitClose, this);
          }
        } else {
          const server = this._server;
          this._removeListeners();
          this._removeListeners = this._server = null;
          server.close(() => {
            emitClose(this);
          });
        }
      }
      /**
       * See if a given request should be handled by this server instance.
       *
       * @param {http.IncomingMessage} req Request object to inspect
       * @return {Boolean} `true` if the request is valid, else `false`
       * @public
       */
      shouldHandle(req) {
        if (this.options.path) {
          const index = req.url.indexOf("?");
          const pathname = index !== -1 ? req.url.slice(0, index) : req.url;
          if (pathname !== this.options.path) return false;
        }
        return true;
      }
      /**
       * Handle a HTTP Upgrade request.
       *
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @public
       */
      handleUpgrade(req, socket, head, cb) {
        socket.on("error", socketOnError);
        const key = req.headers["sec-websocket-key"];
        const upgrade = req.headers.upgrade;
        const version = req.headers["sec-websocket-version"];
        if (req.method !== "GET") {
          const message = "Invalid HTTP method";
          abortHandshakeOrEmitwsClientError(this, req, socket, 405, message, {
            Allow: "GET"
          });
          return;
        }
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          const message = "Invalid Upgrade header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (key === void 0 || !keyRegex.test(key)) {
          const message = "Missing or invalid Sec-WebSocket-Key header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (version !== "13" && version !== "8") {
          const message = "Missing or invalid Sec-WebSocket-Version header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message, {
            "Sec-WebSocket-Version": "13, 8"
          });
          return;
        }
        if (!this.shouldHandle(req)) {
          abortHandshake(socket, 400);
          return;
        }
        const secWebSocketProtocol = req.headers["sec-websocket-protocol"];
        let protocols = /* @__PURE__ */ new Set();
        if (secWebSocketProtocol !== void 0) {
          try {
            protocols = subprotocol2.parse(secWebSocketProtocol);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Protocol header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        const secWebSocketExtensions = req.headers["sec-websocket-extensions"];
        const extensions = {};
        if (this.options.perMessageDeflate && secWebSocketExtensions !== void 0) {
          const perMessageDeflate = new PerMessageDeflate2({
            ...this.options.perMessageDeflate,
            isServer: true,
            maxPayload: this.options.maxPayload
          });
          try {
            const offers = extension2.parse(secWebSocketExtensions);
            if (offers[PerMessageDeflate2.extensionName]) {
              perMessageDeflate.accept(offers[PerMessageDeflate2.extensionName]);
              extensions[PerMessageDeflate2.extensionName] = perMessageDeflate;
            }
          } catch (err) {
            const message = "Invalid or unacceptable Sec-WebSocket-Extensions header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        if (this.options.verifyClient) {
          const info = {
            origin: req.headers[`${version === "8" ? "sec-websocket-origin" : "origin"}`],
            secure: !!(req.socket.authorized || req.socket.encrypted),
            req
          };
          if (this.options.verifyClient.length === 2) {
            this.options.verifyClient(info, (verified, code, message, headers) => {
              if (!verified) {
                return abortHandshake(socket, code || 401, message, headers);
              }
              this.completeUpgrade(
                extensions,
                key,
                protocols,
                req,
                socket,
                head,
                cb
              );
            });
            return;
          }
          if (!this.options.verifyClient(info)) return abortHandshake(socket, 401);
        }
        this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
      }
      /**
       * Upgrade the connection to WebSocket.
       *
       * @param {Object} extensions The accepted extensions
       * @param {String} key The value of the `Sec-WebSocket-Key` header
       * @param {Set} protocols The subprotocols
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @throws {Error} If called more than once with the same socket
       * @private
       */
      completeUpgrade(extensions, key, protocols, req, socket, head, cb) {
        if (!socket.readable || !socket.writable) return socket.destroy();
        if (socket[kWebSocket]) {
          throw new Error(
            "server.handleUpgrade() was called more than once with the same socket, possibly due to a misconfiguration"
          );
        }
        if (this._state > RUNNING) return abortHandshake(socket, 503);
        const digest = createHash("sha1").update(key + GUID).digest("base64");
        const headers = [
          "HTTP/1.1 101 Switching Protocols",
          "Upgrade: websocket",
          "Connection: Upgrade",
          `Sec-WebSocket-Accept: ${digest}`
        ];
        const ws = new this.options.WebSocket(null, void 0, this.options);
        if (protocols.size) {
          const protocol = this.options.handleProtocols ? this.options.handleProtocols(protocols, req) : protocols.values().next().value;
          if (protocol) {
            headers.push(`Sec-WebSocket-Protocol: ${protocol}`);
            ws._protocol = protocol;
          }
        }
        if (extensions[PerMessageDeflate2.extensionName]) {
          const params = extensions[PerMessageDeflate2.extensionName].params;
          const value = extension2.format({
            [PerMessageDeflate2.extensionName]: [params]
          });
          headers.push(`Sec-WebSocket-Extensions: ${value}`);
          ws._extensions = extensions;
        }
        this.emit("headers", headers, req);
        socket.write(headers.concat("\r\n").join("\r\n"));
        socket.removeListener("error", socketOnError);
        ws.setSocket(socket, head, {
          allowSynchronousEvents: this.options.allowSynchronousEvents,
          maxBufferedChunks: this.options.maxBufferedChunks,
          maxFragments: this.options.maxFragments,
          maxPayload: this.options.maxPayload,
          skipUTF8Validation: this.options.skipUTF8Validation
        });
        if (this.clients) {
          this.clients.add(ws);
          ws.on("close", () => {
            this.clients.delete(ws);
            if (this._shouldEmitClose && !this.clients.size) {
              process.nextTick(emitClose, this);
            }
          });
        }
        cb(ws, req);
      }
    };
    module2.exports = WebSocketServer2;
    function addListeners(server, map) {
      for (const event of Object.keys(map)) server.on(event, map[event]);
      return function removeListeners() {
        for (const event of Object.keys(map)) {
          server.removeListener(event, map[event]);
        }
      };
    }
    function emitClose(server) {
      server._state = CLOSED;
      server.emit("close");
    }
    function socketOnError() {
      this.destroy();
    }
    function abortHandshake(socket, code, message, headers) {
      message = message || http.STATUS_CODES[code];
      headers = {
        Connection: "close",
        "Content-Type": "text/html",
        "Content-Length": Buffer.byteLength(message),
        ...headers
      };
      socket.once("finish", socket.destroy);
      socket.end(
        `HTTP/1.1 ${code} ${http.STATUS_CODES[code]}\r
` + Object.keys(headers).map((h) => `${h}: ${headers[h]}`).join("\r\n") + "\r\n\r\n" + message
      );
    }
    function abortHandshakeOrEmitwsClientError(server, req, socket, code, message, headers) {
      if (server.listenerCount("wsClientError")) {
        const err = new Error(message);
        Error.captureStackTrace(err, abortHandshakeOrEmitwsClientError);
        server.emit("wsClientError", err, socket, req);
      } else {
        abortHandshake(socket, code, message, headers);
      }
    }
  }
});

// node_modules/ws/wrapper.mjs
var import_stream = __toESM(require_stream(), 1);
var import_extension = __toESM(require_extension(), 1);
var import_permessage_deflate = __toESM(require_permessage_deflate(), 1);
var import_receiver = __toESM(require_receiver(), 1);
var import_sender = __toESM(require_sender(), 1);
var import_subprotocol = __toESM(require_subprotocol(), 1);
var import_websocket = __toESM(require_websocket(), 1);
var import_websocket_server = __toESM(require_websocket_server(), 1);
var wrapper_default = import_websocket.default;

// shared/util.js
function mulberry32(seed) {
  let a = seed >>> 0;
  return function() {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash2(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177) | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function smooth(t) {
  return t * t * (3 - 2 * t);
}
function noise2(x, y, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  const u = smooth(xf), v = smooth(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, seed = 0, oct = 3) {
  let s = 0, amp = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) {
    s += noise2(x * f, y * f, seed + i * 17) * amp;
    n += amp;
    amp *= 0.5;
    f *= 2;
  }
  return s / n;
}
var clamp = (v, a, b) => v < a ? a : v > b ? b : v;
var lerp = (a, b, t) => a + (b - a) * t;
var dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
function solidAt(world, x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= world.W || ty >= world.H) return 2;
  return world.solid[ty * world.W + tx];
}
function boxBlocked(world, x, y, r) {
  const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
  const W = world.W, H = world.H, s = world.solid;
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return true;
      if (s[ty * W + tx]) return true;
    }
  }
  return false;
}
function moveCircle(world, e, dx, dy, r) {
  const ox = e.x, oy = e.y;
  const len = Math.max(Math.abs(dx), Math.abs(dy));
  const n = Math.max(1, Math.ceil(len / 0.45));
  const sx = dx / n, sy = dy / n;
  for (let i = 0; i < n; i++) {
    if (sx !== 0) {
      if (!boxBlocked(world, e.x + sx, e.y, r)) e.x += sx;
    }
    if (sy !== 0) {
      if (!boxBlocked(world, e.x, e.y + sy, r)) e.y += sy;
    }
  }
  return Math.hypot(e.x - ox, e.y - oy);
}
function followPath(world, e, speed, dt, r) {
  let budget = speed * dt;
  let guard = 0;
  while (e.path && e.pi < e.path.length && budget > 1e-6 && guard++ < 8) {
    const p = e.path[e.pi];
    const dx = p[0] - e.x, dy = p[1] - e.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.03) {
      e.pi++;
      continue;
    }
    const step = Math.min(d, budget);
    const moved = moveCircle(world, e, dx / d * step, dy / d * step, r);
    budget -= step;
    if (d - step < 0.03) {
      e.pi++;
      continue;
    }
    if (moved < step * 0.2) {
      e.pi++;
      budget = 0;
    }
  }
  if (!e.path || e.pi >= e.path.length) {
    e.path = null;
    e.pi = 0;
    return false;
  }
  return true;
}
function blinkDest(world, x, y, tx, ty, range, r = 0.4) {
  let dx = tx - x, dy = ty - y;
  const d = Math.hypot(dx, dy);
  if (d < 0.01) return [x, y];
  const len = Math.min(d, range);
  dx /= d;
  dy /= d;
  for (let l = len; l > 0.2; l -= 0.25) {
    const px = x + dx * l, py = y + dy * l;
    if (!boxBlocked(world, px, py, r)) return [px, py];
  }
  return [x, y];
}
function dashStep(world, e, dt, r = 0.4) {
  const d = e.dash;
  if (!d) return false;
  const step = Math.min(d.left, d.speed * dt);
  const moved = moveCircle(world, e, d.dx * step, d.dy * step, r);
  d.left -= step;
  if (d.left <= 1e-3 || moved < step * 0.3) {
    e.dash = null;
    return false;
  }
  return true;
}
function losClear(world, ax, ay, bx, by, level = 2) {
  const dx = bx - ax, dy = by - ay;
  const d = Math.hypot(dx, dy);
  const n = Math.ceil(d / 0.4);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (solidAt(world, ax + dx * t, ay + dy * t) >= level) return false;
  }
  return true;
}
function walkClear(world, ax, ay, bx, by, r = 0.4) {
  const dx = bx - ax, dy = by - ay;
  const d = Math.hypot(dx, dy);
  const n = Math.ceil(d / 0.4);
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (boxBlocked(world, ax + dx * t, ay + dy * t, r)) return false;
  }
  return true;
}
function nearestOpen(world, x, y, r = 0.4, maxR = 8) {
  if (!boxBlocked(world, x, y, r)) return [x, y];
  const cx = Math.floor(x) + 0.5, cy = Math.floor(y) + 0.5;
  for (let rad = 1; rad <= maxR; rad++) {
    let best = null, bd = 1e9;
    for (let oy = -rad; oy <= rad; oy++) {
      for (let ox = -rad; ox <= rad; ox++) {
        if (Math.max(Math.abs(ox), Math.abs(oy)) !== rad) continue;
        const px = cx + ox, py = cy + oy;
        if (!boxBlocked(world, px, py, r)) {
          const d = dist2(px, py, x, y);
          if (d < bd) {
            bd = d;
            best = [px, py];
          }
        }
      }
    }
    if (best) return best;
  }
  return null;
}
var Heap = class {
  constructor() {
    this.k = [];
    this.v = [];
  }
  get size() {
    return this.k.length;
  }
  push(key, val) {
    const k = this.k, v = this.v;
    let i = k.length;
    k.push(key);
    v.push(val);
    while (i > 0) {
      const p = i - 1 >> 1;
      if (k[p] <= key) break;
      k[i] = k[p];
      v[i] = v[p];
      i = p;
    }
    k[i] = key;
    v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v;
    const top = v[0];
    const lk = k.pop(), lv = v.pop();
    const n = k.length;
    if (n > 0) {
      let i = 0;
      for (; ; ) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && k[c + 1] < k[c]) c++;
        if (k[c] >= lk) break;
        k[i] = k[c];
        v[i] = v[c];
        i = c;
      }
      k[i] = lk;
      v[i] = lv;
    }
    return top;
  }
};
var NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
function findPath(world, sx, sy, gx, gy, maxNodes = 6e3, r = 0.4) {
  if (walkClear(world, sx, sy, gx, gy, r)) return [[gx, gy]];
  const W = world.W, H = world.H, solid = world.solid;
  const s0x = Math.floor(sx), s0y = Math.floor(sy);
  let g0x = Math.floor(gx), g0y = Math.floor(gy);
  if (g0x < 0 || g0y < 0 || g0x >= W || g0y >= H) return null;
  let goalExact = true;
  if (solid[g0y * W + g0x]) {
    const o = nearestOpen(world, gx, gy, 0.1, 6);
    if (!o) return null;
    g0x = Math.floor(o[0]);
    g0y = Math.floor(o[1]);
    goalExact = false;
  }
  const start = s0y * W + s0x, goal = g0y * W + g0x;
  const gScore = /* @__PURE__ */ new Map();
  const from = /* @__PURE__ */ new Map();
  const closed = /* @__PURE__ */ new Set();
  const open = new Heap();
  gScore.set(start, 0);
  open.push(0, start);
  let best = start, bestH = Math.hypot(g0x - s0x, g0y - s0y), nodes = 0, found = false;
  while (open.size) {
    const cur = open.pop();
    if (closed.has(cur)) continue;
    closed.add(cur);
    if (cur === goal) {
      found = true;
      best = cur;
      break;
    }
    if (++nodes > maxNodes) break;
    const cx = cur % W, cy = cur / W | 0, cg = gScore.get(cur);
    for (let i2 = 0; i2 < 8; i2++) {
      const nx = cx + NB[i2][0], ny = cy + NB[i2][1];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (solid[ni] || closed.has(ni)) continue;
      if (i2 >= 4 && (solid[cy * W + nx] || solid[ny * W + cx])) continue;
      const ng = cg + NB[i2][2];
      const og = gScore.get(ni);
      if (og !== void 0 && og <= ng) continue;
      gScore.set(ni, ng);
      from.set(ni, cur);
      const h = Math.hypot(g0x - nx, g0y - ny);
      if (h < bestH) {
        bestH = h;
        best = ni;
      }
      open.push(ng + h * 1.05, ni);
    }
  }
  const pts = [];
  let c = best;
  while (c !== void 0 && c !== start) {
    pts.push([c % W + 0.5, (c / W | 0) + 0.5]);
    c = from.get(c);
  }
  pts.reverse();
  if (found && goalExact) {
    if (pts.length) pts[pts.length - 1] = [gx, gy];
    else pts.push([gx, gy]);
  }
  if (!pts.length) return null;
  const out = [];
  let ax = sx, ay = sy, i = 0;
  while (i < pts.length) {
    let j = Math.min(pts.length - 1, i + 24);
    while (j > i && !walkClear(world, ax, ay, pts[j][0], pts[j][1], r)) j--;
    out.push(pts[j]);
    ax = pts[j][0];
    ay = pts[j][1];
    i = j + 1;
  }
  return out;
}

// shared/defs.js
var TICK_HZ = 20;
var DT = 1 / TICK_HZ;
var PLAYER_R = 0.4;
var BASE_MOVE = 6.2;
var PICKUP_R = 2.6;
var INTERACT_R = 4.5;
var INV_SIZE = 40;
var MAX_RANK = 10;
var MAX_FLASKS = 8;
var basicLock = (aps) => 0.8 / aps;
var basicCast = (aps) => 0.34 / aps;
var skillLock = (sk, aps) => sk.basic ? basicLock(aps) : sk.lock;
var skillCast = (sk, aps) => sk.basic ? basicCast(aps) : sk.cast;
var FLASK_CD = 8;
var ST = {
  DEAD: 1,
  STUN: 2,
  SLOW: 4,
  BURN: 8,
  PHASED: 16,
  CHANNEL: 32,
  MARKED: 64,
  WARDED: 128,
  TAUNT: 256,
  BUFF: 512,
  ROOT: 1024,
  ENRAGE: 2048,
  INVULN: 4096,
  SHIELD: 8192,
  DOWNED: 16384
};
var HF = { CRIT: 1, DODGE: 2, BLOCK: 4, HEAL: 8, DOT: 16, FIRE: 32, FROST: 64, GLOAM: 128, MANA: 256 };
var CLASSES = {
  warden: {
    name: "Warden",
    primary: "str",
    color: "#d9a441",
    blurb: "Shield-sworn keeper of the wall. Stands in the middle of the pack and does not move.",
    attrs: { str: 10, dex: 5, vit: 9, wil: 4 },
    hp: 80,
    hpLvl: 11,
    mp: 30,
    mpLvl: 1.5,
    mpRegen: 1.2,
    weapons: ["sword", "axe", "mace"],
    offhand: "shield",
    skills: ["cleave", "bash", "charge", "rally", "quake", "whirl"],
    talents: [["ironhide", "bloodletter"], ["unbroken", "juggernaut"], ["laststand", "executioner"]]
  },
  kindler: {
    name: "Kindler",
    primary: "wil",
    color: "#ff7a3a",
    blurb: "Carries a coal of the old sun. Burns what the Gloam sends, and warms those beside them.",
    attrs: { str: 3, dex: 5, vit: 6, wil: 12 },
    hp: 52,
    hpLvl: 7,
    mp: 60,
    mpLvl: 4,
    mpRegen: 3.2,
    weapons: ["staff", "wand"],
    offhand: "focus",
    skills: ["bolt", "flare", "step", "hearth", "sunfall", "lance"],
    talents: [["kindling", "warmblood"], ["wildfire", "guidinglight"], ["conflagrate", "phoenix"]]
  },
  nightjar: {
    name: "Nightjar",
    primary: "dex",
    color: "#7fd1b9",
    blurb: "Hunter of the unlit roads. Never where the claws land; always where the arrows come from.",
    attrs: { str: 5, dex: 11, vit: 7, wil: 5 },
    hp: 62,
    hpLvl: 8,
    mp: 40,
    mpLvl: 2.5,
    mpRegen: 2.2,
    weapons: ["bow"],
    offhand: "quiver",
    skills: ["loose", "volley", "tumble", "snare", "mark", "barrage"],
    talents: [["fleetfoot", "deadeye"], ["barbed", "piercing"], ["predator", "ghost"]]
  }
};
var CLASS_IDS = Object.keys(CLASSES);
var TALENT_LEVELS = [3, 6, 9];
var SKILLS = {
  // ---------------- Warden ----------------
  cleave: {
    cls: "warden",
    name: "Cleave",
    slot: 0,
    lvl: 1,
    kind: "arc",
    cost: 0,
    cd: 0,
    range: 2.7,
    arc: 2.3,
    mult: 1,
    perRank: 0.1,
    gain: 3,
    basic: true,
    desc: "Sweep your weapon through everything in front of you. Each foe struck restores 3 spirit."
  },
  bash: {
    cls: "warden",
    name: "Shield Bash",
    slot: 1,
    lvl: 1,
    kind: "melee",
    cost: 8,
    cd: 4,
    range: 3.2,
    lunge: 2,
    arc: 1.4,
    mult: 1.7,
    perRank: 0.14,
    stun: 1.5,
    knock: 2.5,
    cast: 0.18,
    lock: 0.42,
    desc: "Lunge and slam your shield into a foe, stunning it for 1.5s and hurling it back."
  },
  charge: {
    cls: "warden",
    name: "Bulwark Charge",
    slot: 2,
    lvl: 2,
    kind: "dash",
    cost: 12,
    cd: 7,
    range: 9,
    speed: 24,
    width: 1.5,
    mult: 1.4,
    perRank: 0.12,
    stun: 0.6,
    knock: 1.5,
    cast: 0.05,
    lock: 0.45,
    desc: "Rush forward through the pack, battering aside and briefly stunning everything in your path."
  },
  rally: {
    cls: "warden",
    name: "Rallying Cry",
    slot: 3,
    lvl: 4,
    kind: "shout",
    cost: 15,
    cd: 14,
    radius: 9,
    taunt: 4,
    dur: 7,
    dr: 0.25,
    cast: 0.2,
    lock: 0.5,
    perRank: 0.02,
    desc: "Taunt every foe within 9 yards for 4s. You and nearby allies take 25% less damage and mend 2% life per second for 7s."
  },
  quake: {
    cls: "warden",
    name: "Hearthquake",
    slot: 4,
    lvl: 7,
    kind: "ground",
    cost: 20,
    cd: 9,
    range: 6.5,
    radius: 3.6,
    mult: 2.6,
    perRank: 0.2,
    slow: 3,
    cast: 0.4,
    lock: 0.7,
    desc: "Leap and split the ground at the target, dealing heavy damage and slowing survivors for 3s."
  },
  whirl: {
    cls: "warden",
    name: "Cinderwhirl",
    slot: 5,
    lvl: 10,
    kind: "channel",
    cost: 24,
    cd: 10,
    radius: 3,
    dur: 3,
    tick: 0.3,
    mult: 0.62,
    perRank: 0.05,
    cast: 0.05,
    lock: 0.1,
    moveMul: 0.85,
    desc: "Become a wheel of burning steel for 3s, striking everything around you while you move."
  },
  // ---------------- Kindler ----------------
  bolt: {
    cls: "kindler",
    name: "Ember Bolt",
    slot: 0,
    lvl: 1,
    kind: "proj",
    cost: 0,
    cd: 0,
    range: 15,
    speed: 22,
    mult: 1,
    perRank: 0.1,
    basic: true,
    proj: "ember",
    pr: 0.45,
    desc: "Throw a coal of living fire at your foe."
  },
  flare: {
    cls: "kindler",
    name: "Flare",
    slot: 1,
    lvl: 1,
    kind: "cone",
    cost: 10,
    cd: 3,
    range: 6.8,
    arc: 1.25,
    mult: 1.5,
    perRank: 0.13,
    burn: 0.45,
    burnDur: 3,
    cast: 0.2,
    lock: 0.45,
    desc: "Breathe a fan of flame that scorches and ignites everything before you."
  },
  step: {
    cls: "kindler",
    name: "Cinder Step",
    slot: 2,
    lvl: 2,
    kind: "blink",
    cost: 12,
    cd: 6,
    range: 9.5,
    radius: 2.8,
    mult: 0.9,
    perRank: 0.1,
    cast: 0.08,
    lock: 0.25,
    desc: "Vanish in a burst of sparks and reappear at the target. The place you left explodes."
  },
  hearth: {
    cls: "kindler",
    name: "Hearthfire",
    slot: 3,
    lvl: 4,
    kind: "zone",
    cost: 22,
    cd: 16,
    range: 11,
    radius: 4.2,
    dur: 7,
    tick: 0.5,
    heal: 0.045,
    mult: 0.35,
    perRank: 0.05,
    cast: 0.3,
    lock: 0.55,
    desc: "Light a hearth on the ground for 7s. Allies inside are healed; foes inside burn."
  },
  sunfall: {
    cls: "kindler",
    name: "Sunfall",
    slot: 4,
    lvl: 7,
    kind: "ground",
    cost: 26,
    cd: 8,
    range: 13,
    radius: 3.6,
    delay: 0.85,
    mult: 3.4,
    perRank: 0.28,
    stun: 1,
    cast: 0.25,
    lock: 0.5,
    desc: "Call a shard of the dead sun out of the sky. It lands after a moment, stunning and devastating."
  },
  lance: {
    cls: "kindler",
    name: "Sunlance",
    slot: 5,
    lvl: 10,
    kind: "beam",
    cost: 32,
    cd: 11,
    range: 17,
    width: 1.3,
    mult: 4.4,
    perRank: 0.35,
    cast: 0.45,
    lock: 0.8,
    desc: "Gather the light and loose it in a line that passes through everything."
  },
  // ---------------- Nightjar ----------------
  loose: {
    cls: "nightjar",
    name: "Loose",
    slot: 0,
    lvl: 1,
    kind: "proj",
    cost: 0,
    cd: 0,
    range: 16,
    speed: 32,
    mult: 1,
    perRank: 0.1,
    gain: 2,
    basic: true,
    proj: "arrow",
    pr: 0.35,
    desc: "Loose an arrow. Each hit restores 2 spirit."
  },
  volley: {
    cls: "nightjar",
    name: "Volley",
    slot: 1,
    lvl: 1,
    kind: "fan",
    cost: 8,
    cd: 2.5,
    range: 13,
    speed: 30,
    count: 5,
    arc: 0.7,
    mult: 0.8,
    perRank: 0.08,
    proj: "arrow",
    pr: 0.35,
    cast: 0.15,
    lock: 0.4,
    desc: "Loose five arrows in a fan."
  },
  tumble: {
    cls: "nightjar",
    name: "Tumble",
    slot: 2,
    lvl: 2,
    kind: "dash",
    cost: 8,
    cd: 5,
    range: 6.5,
    speed: 21,
    evade: true,
    critNext: 3,
    cast: 0,
    lock: 0.32,
    perRank: 0,
    desc: "Roll clear of harm. You cannot be hit while tumbling, and your next shot within 3s is a critical hit."
  },
  snare: {
    cls: "nightjar",
    name: "Snare",
    slot: 3,
    lvl: 4,
    kind: "zone",
    cost: 12,
    cd: 9,
    range: 10,
    radius: 3.3,
    dur: 5,
    tick: 0.5,
    root: 1.5,
    slow: 2,
    mult: 0.3,
    perRank: 0.05,
    arm: 0.4,
    cast: 0.15,
    lock: 0.35,
    desc: "Throw a snare of barbed wire. Foes who enter are rooted, then slowed, and bleed while inside."
  },
  mark: {
    cls: "nightjar",
    name: "Deathmark",
    slot: 4,
    lvl: 7,
    kind: "mark",
    cost: 10,
    cd: 10,
    range: 15,
    radius: 3.6,
    dur: 8,
    amp: 0.25,
    perRank: 0.02,
    cast: 0.1,
    lock: 0.3,
    desc: "Mark every foe near the target for 8s. Marked foes take 25% more damage from everyone."
  },
  barrage: {
    cls: "nightjar",
    name: "Nightfall",
    slot: 5,
    lvl: 10,
    kind: "zone",
    cost: 28,
    cd: 12,
    range: 14,
    radius: 4.6,
    dur: 3,
    tick: 0.3,
    mult: 0.7,
    perRank: 0.06,
    cast: 0.3,
    lock: 0.55,
    rain: true,
    desc: "Black arrows fall like rain on the target area for 3s."
  }
};
var SKILL_IDS = Object.keys(SKILLS);
var MONSTERS = {
  husk: {
    name: "Husk",
    ai: "melee",
    hp: 20,
    dmg: [4, 7],
    spd: 2.9,
    r: 0.45,
    range: 1.6,
    windup: 0.5,
    atkCd: 1.4,
    xp: 10,
    scale: 1,
    tip: "Slow and stupid. Dangerous only in numbers."
  },
  hound: {
    name: "Cinder Hound",
    ai: "leaper",
    hp: 17,
    dmg: [3, 6],
    spd: 5.6,
    r: 0.45,
    range: 1.5,
    windup: 0.3,
    atkCd: 1.1,
    leapRange: 7,
    leapCd: 5,
    xp: 12,
    scale: 0.9,
    tip: "Circles, then leaps. Step aside when it crouches."
  },
  ashwing: {
    name: "Ashwing",
    ai: "swooper",
    hp: 11,
    dmg: [3, 5],
    spd: 7,
    r: 0.35,
    range: 1.3,
    windup: 0.2,
    atkCd: 2.2,
    xp: 9,
    scale: 0.8,
    flying: true,
    tip: "Darts in, bites, darts out. Catch it on the way in."
  },
  bloat: {
    name: "Cinderbloat",
    ai: "bomber",
    hp: 26,
    dmg: [13, 19],
    spd: 3.7,
    r: 0.55,
    range: 1.8,
    fuse: 0.9,
    blast: 3.2,
    xp: 14,
    scale: 1.1,
    tip: "Bursts when it reaches you or dies. The blast burns its friends too."
  },
  thorn: {
    name: "Thornspitter",
    ai: "ranged",
    hp: 22,
    dmg: [5, 8],
    spd: 3.3,
    r: 0.45,
    range: 10.5,
    windup: 0.45,
    atkCd: 2,
    proj: "thorn",
    projSpd: 12,
    xp: 14,
    scale: 1,
    keep: 7,
    tip: "Spits from afar and backs away. Its thorns are slow enough to sidestep."
  },
  witch: {
    name: "Mire Witch",
    ai: "shaman",
    hp: 30,
    dmg: [4, 7],
    spd: 3,
    r: 0.45,
    range: 9,
    windup: 0.6,
    atkCd: 2.6,
    proj: "hex",
    projSpd: 10,
    raiseCd: 7,
    xp: 24,
    scale: 1.05,
    keep: 8,
    tip: "Raises the dead and mends the living. Kill her first."
  },
  rootling: {
    name: "Rootling",
    ai: "swarm",
    hp: 7,
    dmg: [2, 4],
    spd: 5.8,
    r: 0.3,
    range: 1.2,
    windup: 0.2,
    atkCd: 0.9,
    xp: 4,
    scale: 0.55,
    tip: "A carpet of teeth. Anything that hits an area clears them."
  },
  brute: {
    name: "Bog Brute",
    ai: "brute",
    hp: 115,
    dmg: [12, 18],
    spd: 2.5,
    r: 0.9,
    range: 2.6,
    windup: 1.05,
    atkCd: 2.8,
    slam: 3.3,
    xp: 42,
    scale: 1.7,
    heavy: true,
    tip: "Its slam flattens a wide circle. Walk out of the mark and punish the recovery."
  },
  knight: {
    name: "Vigil Knight",
    ai: "knight",
    hp: 62,
    dmg: [8, 12],
    spd: 3.3,
    r: 0.5,
    range: 1.9,
    windup: 0.5,
    atkCd: 1.6,
    block: 0.8,
    xp: 30,
    scale: 1.15,
    tip: "Its tower shield turns blows from the front. Flank it, stun it, or burn it."
  },
  wraith: {
    name: "Gloam Wraith",
    ai: "wraith",
    hp: 34,
    dmg: [7, 11],
    spd: 4.6,
    r: 0.45,
    range: 1.7,
    windup: 0.45,
    atkCd: 1.2,
    phase: 2.2,
    xp: 28,
    scale: 1.1,
    flying: true,
    tip: "Cannot be touched while faded. It appears behind you: strike in the moment it turns solid."
  },
  chanter: {
    name: "Bell Chanter",
    ai: "chanter",
    hp: 44,
    dmg: [3, 5],
    spd: 2.7,
    r: 0.45,
    range: 9,
    windup: 0.7,
    atkCd: 3,
    proj: "hex",
    projSpd: 9,
    aura: 8,
    xp: 34,
    scale: 1.1,
    keep: 9,
    tip: "Its bell wards every monster nearby. Nothing else dies easily until it does."
  },
  eye: {
    name: "Gloam Eye",
    ai: "turret",
    hp: 52,
    dmg: [9, 14],
    spd: 0,
    r: 0.6,
    range: 14,
    windup: 0.8,
    atkCd: 2.4,
    proj: "orb",
    projSpd: 5.5,
    xp: 30,
    scale: 1.2,
    heavy: true,
    flying: true,
    tip: "Rooted in place. Its orbs follow you slowly: lead them into a wall, or outrun them."
  },
  suneater: {
    name: "Oruun, the Sun-Eater",
    ai: "boss",
    hp: 2600,
    dmg: [16, 24],
    spd: 3.4,
    r: 1.5,
    range: 3.6,
    windup: 0.8,
    atkCd: 2.2,
    xp: 900,
    scale: 3,
    heavy: true,
    boss: true,
    tip: "When the light dies, run to the brazier that still burns."
  }
};
var MONSTER_IDS = Object.keys(MONSTERS);
var AFFIXES = {
  molten: { name: "Molten", color: "#ff5a1e", desc: "Leaves burning ground and bursts on death." },
  swift: { name: "Swift", color: "#ffe36b", desc: "Moves and strikes much faster." },
  warding: { name: "Warding", color: "#6bd5ff", desc: "Its pack takes half damage while it lives." },
  vampiric: { name: "Vampiric", color: "#d4245a", desc: "Heals when it wounds you." },
  chilling: { name: "Gloamtouched", color: "#9b7bff", desc: "Releases rings of cold that slow." }
};
var AFFIX_IDS = Object.keys(AFFIXES);
var ZONES = [
  { id: 0, key: "town", name: "Lasthearth", sub: "The last fire still burning", lvl: [0, 0], safe: true },
  {
    id: 1,
    key: "fields",
    name: "The Ashen Fields",
    sub: "Where the harvest burned",
    lvl: [1, 4],
    table: [["husk", 5], ["hound", 3], ["ashwing", 2], ["bloat", 1.5]]
  },
  {
    id: 2,
    key: "wood",
    name: "The Drownwood",
    sub: "The trees remember water",
    lvl: [5, 8],
    table: [["thorn", 3], ["rootling", 3], ["witch", 1.3], ["brute", 1.2], ["hound", 1.5], ["bloat", 1]]
  },
  {
    id: 3,
    key: "abbey",
    name: "The Sunless Abbey",
    sub: "They prayed until it went dark",
    lvl: [9, 12],
    table: [["knight", 3], ["wraith", 2.5], ["chanter", 1.2], ["eye", 1.2], ["husk", 2], ["thorn", 1]]
  },
  { id: 4, key: "altar", name: "The Eclipse Altar", sub: "Oruun waits", lvl: [13, 13] }
];
var SLOTS = ["weapon", "offhand", "helm", "chest", "gloves", "boots", "ring", "amulet"];
var BASES = {
  // warden weapons
  shortsword: { slot: "weapon", type: "sword", name: "Shortsword", dmg: [4, 7], spd: 1.35, vis: "sword", tier: 0, min: 1, cls: "warden" },
  longsword: { slot: "weapon", type: "sword", name: "Longsword", dmg: [5, 8], spd: 1.3, vis: "sword", tier: 1, min: 5, cls: "warden" },
  warblade: { slot: "weapon", type: "sword", name: "Vigil Blade", dmg: [5, 9], spd: 1.3, vis: "sword", tier: 2, min: 9, cls: "warden" },
  hatchet: { slot: "weapon", type: "axe", name: "Hatchet", dmg: [5, 9], spd: 1.15, vis: "axe", tier: 0, min: 1, cls: "warden" },
  waraxe: { slot: "weapon", type: "axe", name: "Reaver Axe", dmg: [6, 11], spd: 1.12, vis: "axe", tier: 1, min: 6, cls: "warden" },
  cudgel: { slot: "weapon", type: "mace", name: "Cudgel", dmg: [6, 10], spd: 1.02, vis: "mace", tier: 0, min: 1, cls: "warden" },
  maul: { slot: "weapon", type: "mace", name: "Bell Hammer", dmg: [8, 12], spd: 0.98, vis: "mace", tier: 1, min: 7, cls: "warden" },
  // kindler weapons
  ashstaff: { slot: "weapon", type: "staff", name: "Ash Staff", dmg: [5, 9], spd: 1.15, vis: "staff", tier: 0, min: 1, cls: "kindler" },
  pyrestaff: { slot: "weapon", type: "staff", name: "Pyre Staff", dmg: [6, 11], spd: 1.12, vis: "staff", tier: 1, min: 6, cls: "kindler" },
  wand: { slot: "weapon", type: "wand", name: "Coal Wand", dmg: [3, 6], spd: 1.5, vis: "wand", tier: 0, min: 1, cls: "kindler" },
  sunwand: { slot: "weapon", type: "wand", name: "Sunshard Wand", dmg: [4, 7], spd: 1.48, vis: "wand", tier: 1, min: 7, cls: "kindler" },
  // nightjar weapons
  shortbow: { slot: "weapon", type: "bow", name: "Short Bow", dmg: [4, 8], spd: 1.25, vis: "bow", tier: 0, min: 1, cls: "nightjar" },
  longbow: { slot: "weapon", type: "bow", name: "Yew Longbow", dmg: [5, 10], spd: 1.2, vis: "bow", tier: 1, min: 5, cls: "nightjar" },
  duskbow: { slot: "weapon", type: "bow", name: "Dusk Recurve", dmg: [5, 9], spd: 1.35, vis: "bow", tier: 2, min: 9, cls: "nightjar" },
  // offhands
  buckler: { slot: "offhand", type: "shield", name: "Buckler", arm: 6, vis: "shield", tier: 0, min: 1, cls: "warden", implicit: [["block", 8]] },
  towershield: { slot: "offhand", type: "shield", name: "Wall Shield", arm: 9, vis: "shield", tier: 1, min: 6, cls: "warden", implicit: [["block", 12]] },
  focus: { slot: "offhand", type: "focus", name: "Coal Lantern", arm: 1, vis: "lantern", tier: 0, min: 1, cls: "kindler", implicit: [["mp", 10]] },
  sunfocus: { slot: "offhand", type: "focus", name: "Sunglass Lantern", arm: 2, vis: "lantern", tier: 1, min: 6, cls: "kindler", implicit: [["mp", 14], ["mpRegen", 10]] },
  quiver: { slot: "offhand", type: "quiver", name: "Quiver", arm: 2, vis: "quiver", tier: 0, min: 1, cls: "nightjar", implicit: [["aspd", 4]] },
  barbquiver: { slot: "offhand", type: "quiver", name: "Barbed Quiver", arm: 3, vis: "quiver", tier: 1, min: 6, cls: "nightjar", implicit: [["aspd", 5], ["crit", 2]] },
  // helms
  cap: { slot: "helm", type: "cloth", name: "Hood", arm: 2, vis: "hood", tier: 0, min: 1, implicit: [["mp", 6]] },
  leatherhelm: { slot: "helm", type: "hide", name: "Hide Cowl", arm: 4, vis: "cowl", tier: 0, min: 1, implicit: [["dodge", 2]] },
  helm: { slot: "helm", type: "plate", name: "Kettle Helm", arm: 6, vis: "helm", tier: 0, min: 1 },
  greathelm: { slot: "helm", type: "plate", name: "Vigil Helm", arm: 8, vis: "helm", tier: 1, min: 7 },
  circlet: { slot: "helm", type: "cloth", name: "Ember Circlet", arm: 3, vis: "circlet", tier: 1, min: 6, implicit: [["mp", 12]] },
  // chest
  robe: { slot: "chest", type: "cloth", name: "Sootcloth Robe", arm: 4, vis: "robe", tier: 0, min: 1, implicit: [["mp", 10]] },
  jerkin: { slot: "chest", type: "hide", name: "Hide Jerkin", arm: 7, vis: "hide", tier: 0, min: 1, implicit: [["dodge", 3]] },
  hauberk: { slot: "chest", type: "plate", name: "Ring Hauberk", arm: 11, vis: "plate", tier: 0, min: 1 },
  plate: { slot: "chest", type: "plate", name: "Wallguard Plate", arm: 14, vis: "plate", tier: 1, min: 7 },
  vestment: { slot: "chest", type: "cloth", name: "Abbey Vestment", arm: 6, vis: "robe", tier: 1, min: 7, implicit: [["mp", 18]] },
  stalker: { slot: "chest", type: "hide", name: "Stalker Coat", arm: 9, vis: "hide", tier: 1, min: 6, implicit: [["dodge", 5]] },
  // gloves / boots
  wraps: { slot: "gloves", type: "cloth", name: "Wraps", arm: 2, vis: "gloves", tier: 0, min: 1 },
  gauntlets: { slot: "gloves", type: "plate", name: "Gauntlets", arm: 5, vis: "gloves", tier: 1, min: 4 },
  shoes: { slot: "boots", type: "cloth", name: "Road Shoes", arm: 2, vis: "boots", tier: 0, min: 1 },
  greaves: { slot: "boots", type: "plate", name: "Greaves", arm: 5, vis: "boots", tier: 1, min: 4 },
  // jewellery
  ring: { slot: "ring", type: "jewel", name: "Ring", arm: 0, vis: "ring", tier: 0, min: 2 },
  amulet: { slot: "amulet", type: "jewel", name: "Amulet", arm: 0, vis: "amulet", tier: 0, min: 3 }
};
var BASE_IDS = Object.keys(BASES);
var MODS = {
  dmgPct: { v: [8, 16], scale: "slow", slots: ["weapon", "ring", "amulet", "gloves"], pre: "Searing", fmt: "+#% damage" },
  flatDmg: { v: [1, 3], scale: "lin", slots: ["weapon", "ring", "gloves"], pre: "Jagged", fmt: "+# damage" },
  aspd: { v: [4, 9], scale: "flat", slots: ["weapon", "gloves", "ring"], suf: "of Haste", fmt: "+#% attack speed" },
  crit: { v: [2, 5], scale: "flat", slots: ["weapon", "gloves", "ring", "amulet", "helm"], suf: "of the Hawk", fmt: "+#% critical chance" },
  critDmg: { v: [12, 25], scale: "slow", slots: ["weapon", "ring", "amulet"], suf: "of Ruin", fmt: "+#% critical damage" },
  hp: { v: [8, 16], scale: "lin", slots: ["chest", "helm", "gloves", "boots", "offhand", "ring", "amulet"], pre: "Stout", fmt: "+# life" },
  mp: { v: [5, 10], scale: "lin", slots: ["helm", "chest", "ring", "amulet", "offhand"], pre: "Lucid", fmt: "+# spirit" },
  armor: { v: [3, 6], scale: "lin", slots: ["chest", "helm", "gloves", "boots", "offhand"], pre: "Warded", fmt: "+# armor" },
  regen: { v: [0.6, 1.2], scale: "lin", slots: ["chest", "helm", "ring", "amulet", "boots"], suf: "of Mending", fmt: "+# life per second", dec: 1 },
  mpRegen: { v: [8, 16], scale: "flat", slots: ["helm", "ring", "amulet", "offhand"], suf: "of Embers", fmt: "+#% spirit regeneration" },
  loh: { v: [1, 2], scale: "lin", slots: ["weapon", "ring", "gloves"], suf: "of the Leech", fmt: "+# life on hit" },
  move: { v: [5, 9], scale: "flat", slots: ["boots"], suf: "of the Hare", fmt: "+#% movement speed" },
  cdr: { v: [4, 8], scale: "flat", slots: ["helm", "amulet", "offhand"], suf: "of the Hourglass", fmt: "-#% skill cooldowns" },
  str: { v: [2, 4], scale: "lin", slots: SLOTS, pre: "Mighty", fmt: "+# Might" },
  dex: { v: [2, 4], scale: "lin", slots: SLOTS, pre: "Graceful", fmt: "+# Grace" },
  vit: { v: [2, 4], scale: "lin", slots: SLOTS, pre: "Hale", fmt: "+# Vigor" },
  wil: { v: [2, 4], scale: "lin", slots: SLOTS, pre: "Wilful", fmt: "+# Will" },
  dodge: { v: [2, 4], scale: "flat", slots: ["boots", "chest", "gloves"], suf: "of the Moth", fmt: "+#% dodge" },
  block: { v: [3, 6], scale: "flat", slots: ["offhand"], suf: "of the Wall", fmt: "+#% block chance" },
  thorns: { v: [2, 4], scale: "lin", slots: ["chest", "offhand", "helm"], pre: "Barbed", fmt: "# damage to attackers" },
  mf: { v: [6, 14], scale: "flat", slots: ["ring", "amulet", "helm", "boots"], suf: "of Fortune", fmt: "+#% better loot" },
  gf: { v: [10, 25], scale: "flat", slots: ["ring", "amulet", "gloves", "boots"], suf: "of Avarice", fmt: "+#% gold found" },
  aoe: { v: [6, 12], scale: "flat", slots: ["weapon", "amulet", "offhand"], suf: "of the Pyre", fmt: "+#% skill area" },
  skill: { v: [1, 1], scale: "flat", slots: ["weapon", "helm", "amulet", "offhand"], suf: "of Mastery", fmt: "+# to {skill}" },
  mpk: { v: [1, 3], scale: "slow", slots: ["weapon", "ring", "amulet", "helm"], suf: "of the Reaper", fmt: "+# spirit on kill" }
};
var MOD_IDS = Object.keys(MODS);
var UNIQUES = {
  widowwail: { base: "longbow", name: "Widowwail", u: "Loose fires two extra arrows.", mods: [["dmgPct", 22], ["aspd", 10], ["dex", 6]], min: 5 },
  lastcandle: { base: "pyrestaff", name: "The Last Candle", u: "Ember Bolt bursts on impact, burning everything nearby.", mods: [["dmgPct", 24], ["wil", 6], ["mp", 20]], min: 6 },
  oathmaul: { base: "maul", name: "Oathkeeper's Bell", u: "Cleave strikes in a full circle and can stun.", mods: [["dmgPct", 26], ["str", 6], ["hp", 30]], min: 7 },
  stormglass: { base: "sunwand", name: "Stormglass", u: "Ember Bolt forks to two more foes on impact.", mods: [["aspd", 12], ["crit", 6], ["wil", 5]], min: 7 },
  gravecleaver: { base: "waraxe", name: "Gravecleaver", u: "Foes you kill burst, dealing 25% of their life to others nearby.", mods: [["dmgPct", 22], ["critDmg", 30], ["loh", 3]], min: 6 },
  duskfang: { base: "duskbow", name: "Duskfang", u: "Arrows pass through foes and always crit marked targets.", mods: [["dmgPct", 20], ["crit", 6], ["critDmg", 25]], min: 9 },
  gloamstriders: { base: "greaves", name: "Gloamstriders", u: "You leave a trail of fire where you walk.", mods: [["move", 14], ["dodge", 5], ["hp", 24]], min: 4 },
  deadsuncrown: { base: "circlet", name: "Crown of the Dead Sun", u: "+1 to all skills.", mods: [["cdr", 14], ["mp", 24], ["wil", 5], ["str", 5], ["dex", 5]], min: 6 },
  heartcoal: { base: "amulet", name: "Heartcoal", u: "When you are struck there is a 25% chance to release a nova of flame.", mods: [["hp", 28], ["regen", 3], ["dmgPct", 12]], min: 4 },
  vowofashes: { base: "ring", name: "Vow of Ashes", u: "Below 40% life you deal 50% more damage and your hits heal you.", mods: [["dmgPct", 14], ["crit", 5], ["hp", 16]], min: 4 },
  paleaegis: { base: "towershield", name: "Palewarden Aegis", u: "Blocked blows are returned threefold to the attacker.", mods: [["block", 12], ["armor", 14], ["hp", 30], ["thorns", 6]], min: 6 },
  wallguard: { base: "plate", name: "The Unlit Vigil", u: "While you stand still you take 30% less damage.", mods: [["armor", 16], ["hp", 40], ["vit", 6]], min: 7 },
  mothcoat: { base: "stalker", name: "Mothwing Coat", u: "Dodging a blow makes your next attack a critical hit.", mods: [["dodge", 9], ["dex", 6], ["hp", 22], ["move", 6]], min: 6 },
  emberwraps: { base: "gauntlets", name: "Kindled Grasp", u: "Your basic attacks set foes alight.", mods: [["aspd", 10], ["dmgPct", 12], ["crit", 4]], min: 4 }
};
var UNIQUE_IDS = Object.keys(UNIQUES);
var FLASK_PRICE = 30;

// shared/world.js
var T = {
  CLIFF: 0,
  GRASS: 1,
  ROAD: 2,
  COBBLE: 3,
  MUD: 4,
  WATER: 5,
  STONE: 6,
  WALL: 7,
  TREE: 8,
  FENCE: 9,
  BRIDGE: 10,
  ARENA: 11,
  DIRT: 12,
  ROCK: 13,
  GRAVE: 14,
  PILLAR: 15,
  HEARTH: 16
};
var T_SOLID = [2, 0, 0, 0, 0, 1, 0, 2, 2, 1, 0, 0, 0, 2, 1, 2, 2];
var WORLD_W = 224;
var WORLD_H = 448;
var WORLD_SEED = 90210;
var CX = 112;
var TOWN = { x0: 86, x1: 138, y0: 384, y1: 436, cx: 112, cy: 410 };
var ARENA = { x: 112, y: 30, r: 15 };
var RIVER_Y = 267;
var ABBEY_Y = 150;
var NAVE_Y0 = 46;
var NAVE_Y1 = 98;
var cached = null;
function getWorld() {
  return cached || (cached = makeWorld(WORLD_SEED));
}
function makeWorld(seed = WORLD_SEED) {
  const W = WORLD_W, H = WORLD_H;
  const tiles = new Uint8Array(W * H);
  const rnd = mulberry32(seed);
  const props = [], lights = [], camps = [];
  const idx = (x, y) => y * W + x;
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const set = (x, y, t) => {
    if (inb(x, y)) tiles[idx(x, y)] = t;
  };
  const get = (x, y) => inb(x, y) ? tiles[idx(x, y)] : T.CLIFF;
  const amp = (y) => clamp((372 - y) / 40, 0, 1) * clamp((y - 112) / 40, 0, 1);
  const cxAt = (y) => CX + (noise2(y * 0.012, 3.3, seed) - 0.5) * 2 * 30 * amp(y);
  const roadX = (y) => cxAt(y) + (noise2(y * 0.045, 9.1, seed + 5) - 0.5) * 2 * 9 * amp(y);
  const hwAt = (y) => {
    if (y >= TOWN.y0 - 4) return 40;
    if (y >= RIVER_Y) return lerp(46, 64, clamp((TOWN.y0 - y) / 30, 0, 1));
    if (y >= ABBEY_Y) return 58;
    if (y >= NAVE_Y1) return 48;
    return 26;
  };
  const zoneAt = (x, y) => {
    if (x >= TOWN.x0 && x <= TOWN.x1 && y >= TOWN.y0 && y <= TOWN.y1) return 0;
    if (y >= RIVER_Y) return 1;
    if (y > ABBEY_Y + 1) return 2;
    if (y >= NAVE_Y0 + 2) return 3;
    return 4;
  };
  for (let y = 0; y < H; y++) {
    const c = cxAt(y), hw = hwAt(y), rx = roadX(y);
    for (let x = 0; x < W; x++) {
      const edge = hw + (fbm(x * 0.07, y * 0.07, seed + 1) - 0.5) * 16;
      const d = Math.abs(x + 0.5 - c);
      if (d > edge || y < 8 || y > H - 6 || x < 3 || x > W - 4) {
        tiles[idx(x, y)] = T.CLIFF;
        continue;
      }
      const z = zoneAt(x, y);
      const h = hash2(x, y, seed + 2);
      const dRoad = Math.abs(x + 0.5 - rx);
      let t;
      if (z <= 1) {
        t = fbm(x * 0.11, y * 0.11, seed + 3) > 0.6 ? T.DIRT : T.GRASS;
        if (dRoad < 1.8 && y >= RIVER_Y) t = T.ROAD;
        else if (dRoad > 4 && h < 0.011) t = T.TREE;
        else if (dRoad > 3 && h > 0.996) t = T.ROCK;
      } else if (z === 2) {
        t = T.MUD;
        const pool = fbm(x * 0.075, y * 0.075, seed + 4);
        const dens = 0.02 + 0.09 * fbm(x * 0.05, y * 0.05, seed + 6);
        if (dRoad < 1.6) t = T.ROAD;
        else if (pool > 0.665 && dRoad > 5 && y < RIVER_Y - 8 && y > ABBEY_Y + 6) t = T.WATER;
        else if (dRoad > 3 && h < dens) t = T.TREE;
        else if (dRoad > 3 && h > 0.994) t = T.ROCK;
        else if (pool < 0.36) t = T.GRASS;
      } else {
        t = fbm(x * 0.1, y * 0.1, seed + 7) > 0.47 ? T.STONE : T.DIRT;
        if (dRoad < 2.2) t = T.STONE;
        else if (dRoad > 4 && h < 6e-3) t = T.TREE;
        else if (dRoad > 4 && h > 0.995) t = T.ROCK;
      }
      tiles[idx(x, y)] = t;
    }
  }
  const bridgeX = Math.round(roadX(RIVER_Y));
  for (let x = 0; x < W; x++) {
    const ry = RIVER_Y + (noise2(x * 0.05, 1.7, seed + 8) - 0.5) * 7;
    for (let y = RIVER_Y - 9; y <= RIVER_Y + 9; y++) {
      if (get(x, y) === T.CLIFF) continue;
      if (Math.abs(y + 0.5 - ry) < 3.4) set(x, y, T.WATER);
    }
  }
  for (let y = RIVER_Y - 9; y <= RIVER_Y + 9; y++) {
    for (let x = bridgeX - 3; x <= bridgeX + 3; x++) {
      const t = get(x, y);
      if (t === T.WATER) set(x, y, T.BRIDGE);
      else if (t === T.TREE || t === T.ROCK) set(x, y, T.ROAD);
    }
  }
  props.push({ t: "bridge", x: bridgeX + 0.5, y: RIVER_Y + 0.5, r: 0, s: 1 });
  const rect = (x0, y0, x1, y1, t) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, t);
  };
  rect(TOWN.x0 - 6, TOWN.y0 - 2, TOWN.x1 + 6, TOWN.y1 + 6, T.GRASS);
  rect(TOWN.x0, TOWN.y0, TOWN.x1, TOWN.y1, T.COBBLE);
  for (let x = TOWN.x0; x <= TOWN.x1; x++) {
    set(x, TOWN.y0, T.WALL);
    set(x, TOWN.y0 + 1, T.WALL);
    set(x, TOWN.y1, T.WALL);
    set(x, TOWN.y1 - 1, T.WALL);
  }
  for (let y = TOWN.y0; y <= TOWN.y1; y++) {
    set(TOWN.x0, y, T.WALL);
    set(TOWN.x0 + 1, y, T.WALL);
    set(TOWN.x1, y, T.WALL);
    set(TOWN.x1 - 1, y, T.WALL);
  }
  rect(TOWN.x0 - 8, TOWN.y1 + 1, TOWN.x1 + 8, TOWN.y1 + 8, T.CLIFF);
  rect(109, TOWN.y0, 115, TOWN.y0 + 1, T.COBBLE);
  for (let y = TOWN.y0 - 14; y < TOWN.y0; y++) for (let x = 110; x <= 114; x++) set(x, y, T.ROAD);
  props.push({ t: "gatearch", x: 112.5, y: TOWN.y0 + 1, r: 0, s: 1 });
  const houses = [[90, 389, 99, 396], [125, 389, 134, 396], [90, 401, 97, 408], [127, 401, 134, 408], [90, 414, 98, 421], [126, 414, 134, 421], [99, 427, 106, 432], [118, 427, 125, 432], [90, 426, 95, 432], [129, 426, 134, 432]];
  houses.forEach(([x0, y0, x1, y1], i) => {
    rect(x0, y0, x1, y1, T.WALL);
    props.push({ t: "house", x: (x0 + x1 + 1) / 2, y: (y0 + y1 + 1) / 2, w: x1 - x0 + 1, h: y1 - y0 + 1, r: 0, s: 1, v: i });
  });
  rect(111, 409, 113, 411, T.HEARTH);
  props.push({ t: "hearth", x: 112.5, y: 410.5, r: 0, s: 1 });
  lights.push({ x: 112.5, y: 410.5, c: 16747066, r: 26, i: 3.2, h: 3.2, k: "hearth" });
  const torch = (x, y, k = "torch") => {
    props.push({ t: k, x, y, r: 0, s: 1 });
    lights.push({ x, y, c: 16752720, r: 11, i: 1.5, h: 2.4, k: "torch" });
  };
  torch(108.3, 386.6);
  torch(116.7, 386.6);
  torch(108.3, 383.2);
  torch(116.7, 383.2);
  torch(100.5, 398.5);
  torch(124.5, 398.5);
  torch(100.5, 423.5);
  torch(124.5, 423.5);
  torch(107.5, 433.5);
  torch(117.5, 433.5);
  torch(88.5, 411.5);
  torch(136.5, 411.5);
  props.push({ t: "stall", x: 103.5, y: 406.5, r: Math.PI / 2, s: 1, v: 0 });
  props.push({ t: "stall", x: 121.5, y: 406.5, r: -Math.PI / 2, s: 1, v: 1 });
  props.push({ t: "anvil", x: 121.5, y: 417.5, r: 0, s: 1 });
  props.push({ t: "well", x: 104.5, y: 419.5, r: 0, s: 1 });
  set(104, 419, T.ROCK);
  set(121, 417, T.FENCE);
  for (const [x, y] of [[100.5, 391.5], [101.5, 392.6], [123.5, 391.5], [98.6, 410.5], [125.6, 410.2], [116.5, 426], [108.5, 426.2]]) {
    props.push({ t: rnd() < 0.5 ? "crate" : "barrel", x, y, r: rnd() * 6.28, s: 0.9 + rnd() * 0.3 });
  }
  props.push({ t: "banner", x: 107.5, y: 386.3, r: 0, s: 1 });
  props.push({ t: "banner", x: 117.5, y: 386.3, r: 0, s: 1 });
  const npcs = [
    { id: "quarter", x: 104.5, y: 405.5, f: 0.3 },
    { id: "gambler", x: 120.5, y: 405.5, f: Math.PI - 0.3 },
    { id: "keeper", x: 112.5, y: 414.2, f: -Math.PI / 2 },
    { id: "smith", x: 120.5, y: 418.6, f: Math.PI + 0.5 }
  ];
  const gateX = Math.round(roadX(ABBEY_Y));
  for (let x = 0; x < W; x++) {
    if (get(x, ABBEY_Y) === T.CLIFF && get(x, ABBEY_Y + 1) === T.CLIFF) continue;
    if (Math.abs(x - gateX) <= 3) {
      set(x, ABBEY_Y, T.STONE);
      set(x, ABBEY_Y + 1, T.STONE);
      continue;
    }
    set(x, ABBEY_Y, T.WALL);
    set(x, ABBEY_Y + 1, T.WALL);
  }
  props.push({ t: "gatearch", x: gateX + 0.5, y: ABBEY_Y + 1, r: 0, s: 1.15, v: 1 });
  for (let y = 8; y < NAVE_Y1; y++) for (let x = 0; x < W; x++) {
    const inNave = x >= 103 && x <= 121 && y >= NAVE_Y0 - 1;
    const inArena = Math.hypot(x + 0.5 - ARENA.x, y + 0.5 - ARENA.y) < ARENA.r + 2.2;
    if (!inNave && !inArena) set(x, y, T.CLIFF);
  }
  for (let y = NAVE_Y0 - 1; y < NAVE_Y1; y++) {
    for (let x = 103; x <= 121; x++) set(x, y, x === 103 || x === 121 ? T.WALL : T.STONE);
    if (y % 6 === 2 && y < NAVE_Y1 - 3 && y > NAVE_Y0 + 2) {
      set(106, y, T.PILLAR);
      set(118, y, T.PILLAR);
      props.push({ t: "pillar", x: 106.5, y: y + 0.5, r: 0, s: 1 }, { t: "pillar", x: 118.5, y: y + 0.5, r: 0, s: 1 });
    }
    if (y % 12 === 5) {
      for (const bx of [108.5, 116.5]) {
        props.push({ t: "brazier", x: bx, y: y + 0.5, r: 0, s: 0.8, v: 1 });
        lights.push({ x: bx, y: y + 0.5, c: 8369407, r: 10, i: 1.3, h: 1.6, k: "cold" });
      }
    }
  }
  for (let x = 97; x <= 127; x++) {
    if (get(x, NAVE_Y1) === T.CLIFF) set(x, NAVE_Y1, T.STONE);
  }
  for (let y = 0; y < 50; y++) for (let x = 80; x < 146; x++) {
    const d = Math.hypot(x + 0.5 - ARENA.x, y + 0.5 - ARENA.y);
    if (d < ARENA.r) set(x, y, T.ARENA);
    else if (d < ARENA.r + 2.2 && !(Math.abs(x + 0.5 - ARENA.x) < 3.5 && y > ARENA.y)) set(x, y, T.WALL);
    else if (d < ARENA.r + 2.2) set(x, y, T.ARENA);
  }
  const braziers = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    braziers.push({ x: ARENA.x + Math.cos(a) * 9.5, y: ARENA.y + Math.sin(a) * 9.5 });
  }
  props.push({ t: "altar", x: ARENA.x, y: ARENA.y - 11, r: 0, s: 1 });
  const zr = mulberry32(seed + 99);
  const walkableT = (t) => T_SOLID[t] === 0;
  for (let n = 0; n < 9; n++) {
    const w = 9 + Math.floor(zr() * 8), h = 8 + Math.floor(zr() * 7);
    const y0 = 102 + Math.floor(zr() * 36), c = cxAt(y0);
    const side = zr() < 0.5 ? -1 : 1;
    const x0 = Math.round(c + side * (8 + zr() * 26)) - (side < 0 ? w : 0);
    if (Math.abs(x0 + w / 2 - roadX(y0 + h / 2)) < w / 2 + 4) continue;
    let ok = true;
    for (let y = y0 - 1; y <= y0 + h + 1 && ok; y++) for (let x = x0 - 1; x <= x0 + w + 1; x++) {
      const t = get(x, y);
      if (t === T.CLIFF || t === T.WALL) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    if (n % 3 === 0) {
      for (let y = y0; y < y0 + h; y += 3) for (let x = x0; x < x0 + w; x += 2) if (zr() < 0.62 && walkableT(get(x, y))) {
        set(x, y, T.GRAVE);
        props.push({ t: "grave", x: x + 0.5, y: y + 0.5, r: (zr() - 0.5) * 0.5, s: 0.85 + zr() * 0.4, v: Math.floor(zr() * 3) });
      }
      props.push({ t: "candles", x: x0 + w / 2, y: y0 + h / 2 + 0.5, r: 0, s: 1 });
      lights.push({ x: x0 + w / 2, y: y0 + h / 2 + 0.5, c: 8825087, r: 9, i: 1.1, h: 0.8, k: "cold" });
    } else {
      for (let x = x0; x < x0 + w; x++) for (const y of [y0, y0 + h - 1]) if (Math.abs(x - (x0 + w / 2)) > 2 && zr() < 0.72 && walkableT(get(x, y))) set(x, y, T.WALL);
      for (let y = y0; y < y0 + h; y++) for (const x of [x0, x0 + w - 1]) if (Math.abs(y - (y0 + h / 2)) > 2 && zr() < 0.72 && walkableT(get(x, y))) set(x, y, T.WALL);
      for (const [px, py] of [[x0 + 2, y0 + 2], [x0 + w - 3, y0 + 2], [x0 + 2, y0 + h - 3], [x0 + w - 3, y0 + h - 3]]) if (walkableT(get(px, py))) {
        set(px, py, T.PILLAR);
        props.push({ t: zr() < 0.5 ? "pillar" : "brokenpillar", x: px + 0.5, y: py + 0.5, r: zr() * 6.28, s: 1 });
      }
      if (zr() < 0.7) {
        props.push({ t: "statue", x: x0 + w / 2 + 0.5, y: y0 + h / 2 + 0.5, r: zr() * 6.28, s: 1 });
        set(Math.floor(x0 + w / 2), Math.floor(y0 + h / 2), T.PILLAR);
      }
    }
  }
  for (let n = 0; n < 9; n++) {
    const y0 = 282 + Math.floor(zr() * 86), c = roadX(y0);
    const side = zr() < 0.5 ? -1 : 1;
    const x0 = Math.round(c + side * (9 + zr() * 34));
    const w = 6 + Math.floor(zr() * 4), h = 5 + Math.floor(zr() * 3);
    let ok = true;
    for (let y = y0 - 1; y <= y0 + h && ok; y++) for (let x = x0 - 1; x <= x0 + w; x++) if (get(x, y) === T.CLIFF || get(x, y) === T.ROAD) {
      ok = false;
      break;
    }
    if (!ok) continue;
    if (n % 2 === 0) {
      for (let x = x0; x < x0 + w; x++) for (const y of [y0, y0 + h - 1]) if (zr() < 0.66 && Math.abs(x - x0 - w / 2) > 1) set(x, y, T.WALL);
      for (let y = y0; y < y0 + h; y++) for (const x of [x0, x0 + w - 1]) if (zr() < 0.66) set(x, y, T.WALL);
      props.push({ t: "campfire", x: x0 + w / 2, y: y0 + h / 2, r: 0, s: 1 });
      lights.push({ x: x0 + w / 2, y: y0 + h / 2, c: 16742960, r: 10, i: 1.5, h: 0.7, k: "fire" });
    } else {
      const horiz = zr() < 0.5;
      for (let i = 0; i < 8 + Math.floor(zr() * 8); i++) {
        const x = horiz ? x0 + i : x0, y = horiz ? y0 : y0 + i;
        if (zr() < 0.8 && walkableT(get(x, y))) set(x, y, T.FENCE);
      }
      props.push({ t: "wagon", x: x0 + 2.5, y: y0 + 2.5, r: zr() * 6.28, s: 1 });
      lights.push({ x: x0 + 2.5, y: y0 + 2.5, c: 16738848, r: 9, i: 1.3, h: 1, k: "fire" });
      set(x0 + 2, y0 + 2, T.FENCE);
    }
  }
  const waypoints = [
    { id: "town", name: "Lasthearth", x: 112.5, y: 398.5, zone: 0 },
    { id: "bridge", name: "The Weeping Bridge", x: bridgeX + 0.5, y: RIVER_Y - 12.5, zone: 2 },
    { id: "abbey", name: "The Abbey Doors", x: gateX + 0.5, y: ABBEY_Y - 6.5, zone: 3 },
    { id: "altar", name: "The Nave", x: 112.5, y: NAVE_Y1 - 6.5, zone: 3 }
  ];
  for (const w of waypoints) {
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
      const tx = Math.floor(w.x) + x, ty = Math.floor(w.y) + y;
      if (T_SOLID[get(tx, ty)] && get(tx, ty) !== T.CLIFF) set(tx, ty, w.zone === 0 ? T.COBBLE : T.STONE);
      else if (w.zone !== 0 && get(tx, ty) !== T.CLIFF && Math.abs(x) < 2 && Math.abs(y) < 2) set(tx, ty, T.STONE);
    }
    props.push({ t: "waystone", x: w.x, y: w.y, r: 0, s: 1, id: w.id });
    lights.push({ x: w.x, y: w.y, c: 8380671, r: 8, i: 1.1, h: 1.5, k: "way" });
  }
  for (let y = TOWN.y0 - 10; y > ABBEY_Y + 4; y -= 21) {
    if (Math.abs(y - RIVER_Y) < 12) continue;
    const x = Math.round(roadX(y)) + (Math.floor(y / 21) % 2 ? 3 : -3);
    if (T_SOLID[get(x, y)] === 0) {
      set(x, y, T.FENCE);
      props.push({ t: "lantern", x: x + 0.5, y: y + 0.5, r: 0, s: 1 });
      lights.push({ x: x + 0.5, y: y + 0.5, c: 16756832, r: 10, i: 1.2, h: 2.6, k: "lantern" });
    }
  }
  for (const by of [RIVER_Y - 8, RIVER_Y + 8]) for (const bx of [bridgeX - 3.5, bridgeX + 4.5]) {
    props.push({ t: "lantern", x: bx, y: by + 0.5, r: 0, s: 1 });
    lights.push({ x: bx, y: by + 0.5, c: 16756832, r: 9, i: 1.2, h: 2.6, k: "lantern" });
  }
  for (let n = 0; n < 70; n++) {
    const y = ABBEY_Y + 6 + Math.floor(zr() * (RIVER_Y - ABBEY_Y - 16)), x = Math.round(cxAt(y) + (zr() - 0.5) * 100);
    if (get(x, y) !== T.MUD && get(x, y) !== T.GRASS) continue;
    props.push({ t: "mushroom", x: x + 0.5, y: y + 0.5, r: zr() * 6.28, s: 0.7 + zr() * 0.8 });
    if (n % 2 === 0) lights.push({ x: x + 0.5, y: y + 0.5, c: 4194240, r: 7, i: 0.9, h: 0.5, k: "shroom" });
  }
  const solid = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = tiles[idx(x, y)];
    solid[idx(x, y)] = T_SOLID[t];
    const h = hash2(x, y, seed + 11), h2 = hash2(x, y, seed + 12);
    const z = zoneAt(x, y);
    if (t === T.TREE) props.push({ t: z === 2 ? "swamptree" : z >= 3 ? "deadpine" : "deadtree", x: x + 0.5, y: y + 0.5, r: h * 6.28, s: 0.8 + h2 * 0.6, v: Math.floor(h * 4) });
    else if (t === T.ROCK && !(x === 104 && y === 419)) props.push({ t: "rock", x: x + 0.5, y: y + 0.5, r: h * 6.28, s: 0.7 + h2 * 0.7, v: Math.floor(h * 3) });
    else if ((t === T.GRASS || t === T.DIRT) && z === 1 && h > 0.985) props.push({ t: h2 < 0.3 ? "bones" : h2 < 0.6 ? "stump" : "deadbush", x: x + 0.5, y: y + 0.5, r: h2 * 6.28, s: 0.8 + h2 * 0.5 });
    else if ((t === T.MUD || t === T.GRASS) && z === 2 && h > 0.975) props.push({ t: h2 < 0.6 ? "reeds" : "deadbush", x: x + 0.5, y: y + 0.5, r: h2 * 6.28, s: 0.8 + h2 * 0.6 });
    else if ((t === T.STONE || t === T.DIRT) && z === 3 && h > 0.988) props.push({ t: h2 < 0.5 ? "bones" : "rubble", x: x + 0.5, y: y + 0.5, r: h2 * 6.28, s: 0.8 + h2 * 0.5 });
  }
  const reach = new Uint8Array(W * H);
  const spawn2 = { x: 112.5, y: 403.5 };
  {
    const q = [idx(Math.floor(spawn2.x), Math.floor(spawn2.y))];
    reach[q[0]] = 1;
    while (q.length) {
      const c = q.pop();
      const x = c % W, y = c / W | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!inb(nx, ny)) continue;
        const ni = idx(nx, ny);
        if (reach[ni] || solid[ni]) continue;
        reach[ni] = 1;
        q.push(ni);
      }
    }
  }
  const open3 = (x, y) => {
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      if (!inb(x + ox, y + oy) || !reach[idx(x + ox, y + oy)]) return false;
    }
    return true;
  };
  const cr = mulberry32(seed + 7);
  const pick = (table) => {
    let tot = 0;
    for (const e of table) tot += e[1];
    let r = cr() * tot;
    for (const e of table) {
      r -= e[1];
      if (r <= 0) return e[0];
    }
    return table[0][0];
  };
  const bands = [[1, RIVER_Y + 8, TOWN.y0 - 17], [2, ABBEY_Y + 8, RIVER_Y - 20], [3, NAVE_Y1 + 4, ABBEY_Y - 12]];
  for (const [z, ya, yb] of bands) {
    const zone = ZONES[z];
    const cell = z === 1 ? 13 : 14;
    for (let gy = ya; gy < yb; gy += cell) for (let gx = 20; gx < W - 20; gx += cell) {
      let px = 0, py = 0, ok = false;
      for (let tries = 0; tries < 6 && !ok; tries++) {
        px = Math.floor(gx + cr() * cell);
        py = Math.floor(gy + cr() * cell);
        ok = inb(px, py) && open3(px, py) && zoneAt(px, py) === z;
        if (ok) {
          for (const w of waypoints) if (Math.hypot(px - w.x, py - w.y) < 12) ok = false;
        }
      }
      if (!ok) continue;
      const prog = clamp((yb - py) / (yb - ya), 0, 1);
      let lvl = Math.round(lerp(zone.lvl[0], zone.lvl[1], prog) + (cr() - 0.5) * 0.9);
      lvl = clamp(lvl, zone.lvl[0], zone.lvl[1]);
      const near = z === 1 && py > TOWN.y0 - 46;
      if (near && cr() < 0.35) continue;
      const elite = !near && cr() < 0.24;
      let type = near ? cr() < 0.75 ? "husk" : "hound" : pick(zone.table);
      if (elite && (type === "bloat" || type === "rootling" || type === "eye")) type = z === 1 ? "husk" : z === 2 ? "brute" : "knight";
      const second = !near && cr() < 0.45 ? pick(zone.table) : null;
      let n = near ? 2 + Math.floor(cr() * 2) : type === "rootling" ? 7 + Math.floor(cr() * 4) : type === "brute" || type === "eye" ? 1 + Math.floor(cr() * 2) : type === "witch" || type === "chanter" ? 1 : 3 + Math.floor(cr() * 3);
      const mobs = [];
      if (elite) {
        mobs.push([type, 2]);
        const mt = type === "brute" ? "thorn" : type;
        for (let i = 0; i < 3 + Math.floor(cr() * 2); i++) mobs.push([mt, 1]);
      } else {
        for (let i = 0; i < n; i++) mobs.push([type, 0]);
        if (type === "witch" || type === "chanter") {
          const esc = z === 2 ? "thorn" : "knight";
          for (let i = 0; i < 3; i++) mobs.push([i < 2 ? esc : z === 2 ? "hound" : "husk", 0]);
        } else if (second && second !== type) {
          const m = second === "rootling" ? 4 : second === "brute" || second === "eye" || second === "witch" || second === "chanter" ? 1 : 2;
          for (let i = 0; i < m; i++) mobs.push([second, 0]);
        }
      }
      camps.push({ x: px + 0.5, y: py + 0.5, zone: z, lvl, elite, mobs });
    }
  }
  camps.push({ x: 112.5, y: 84.5, zone: 3, lvl: 12, elite: false, mobs: [["knight", 0], ["knight", 0], ["knight", 0], ["chanter", 0]] });
  camps.push({ x: 112.5, y: 70.5, zone: 3, lvl: 12, elite: true, mobs: [["knight", 2], ["wraith", 1], ["wraith", 1], ["knight", 1]] });
  camps.push({ x: 112.5, y: 58.5, zone: 3, lvl: 12, elite: false, mobs: [["eye", 0], ["eye", 0], ["wraith", 0], ["wraith", 0], ["wraith", 0]] });
  const road = [];
  for (let y = TOWN.y0 + 14; y >= NAVE_Y0; y -= 4) road.push([y > TOWN.y0 - 14 ? 112.5 : y < NAVE_Y1 + 6 ? 112.5 : Math.round(roadX(y)) + 0.5, y + 0.5]);
  const world = {
    W,
    H,
    seed,
    tiles,
    solid,
    props,
    lights,
    camps,
    road,
    pois: { spawn: spawn2, hearth: { x: 112.5, y: 410.5 }, gate: { x: 112.5, y: TOWN.y0 + 1 }, outside: { x: 112.5, y: TOWN.y0 - 8 }, waypoints, npcs, arena: ARENA, braziers, bossSpawn: { x: ARENA.x, y: ARENA.y - 4 }, bridge: { x: bridgeX + 0.5, y: RIVER_Y + 0.5 }, abbeyGate: { x: gateX + 0.5, y: ABBEY_Y + 0.5 } },
    zoneAt,
    roadX,
    reach,
    tileAt: (x, y) => get(Math.floor(x), Math.floor(y)),
    inTown: (x, y) => x >= TOWN.x0 && x <= TOWN.x1 + 1 && y >= TOWN.y0 && y <= TOWN.y1 + 1
  };
  return world;
}

// client/src/state.js
function createState() {
  const listeners = /* @__PURE__ */ new Map();
  const G2 = {
    world: getWorld(),
    now: 0,
    // client clock in seconds (performance.now()/1000), set once per frame
    dt: 0,
    connected: false,
    joined: false,
    realm: "main",
    film: false,
    myId: 0,
    me: null,
    // own player entity (same object as entities.get(myId)); x/y are client-predicted
    entities: /* @__PURE__ */ new Map(),
    // id -> Ent
    projectiles: /* @__PURE__ */ new Map(),
    // pid -> {id, kind, x, y, vx, vy, ttl, owner, born, homing}
    char: null,
    // character sheet (see PROTOCOL.md "Char")
    inv: null,
    // { items: Array(INV_SIZE) of item|null, equip: {slot: item|null} }
    cds: {},
    // skillId|'flask' -> { end: seconds on G.now clock, dur: seconds }
    party: null,
    // { id, leader, members:[{id,name,cls,lvl}] } | null
    partyPos: /* @__PURE__ */ new Map(),
    // id -> {x,y,hp,mhp,lvl,zone}
    invites: [],
    // pending party invites [{id,name}]
    trade: null,
    // trade window state | null
    tradeReqs: [],
    // pending trade requests [{id,name}]
    chatLog: [],
    // [{ch, from, fromId, text, t}]
    zone: 0,
    // zone id the player is standing in
    dead: false,
    boss: null,
    // {id, hp, mhp, phase, name} while the boss is in view
    ping: 0,
    // ms round trip
    mouse: { x: 0, y: 0, wx: 0, wy: 0, hover: 0, down: false },
    // screen px, world point under cursor, hovered entity id
    cam: { zoom: 1, shake: 0, lookX: 0, lookY: 0, yaw: 0 },
    // film/juice controls read by the renderer
    settings: { sfx: 0.8, music: 0.5, shake: true },
    on(evt, fn) {
      let a = listeners.get(evt);
      if (!a) listeners.set(evt, a = []);
      a.push(fn);
      return fn;
    },
    off(evt, fn) {
      const a = listeners.get(evt);
      if (a) {
        const i = a.indexOf(fn);
        if (i >= 0) a.splice(i, 1);
      }
    },
    emit(evt, a, b, c, d) {
      const l = listeners.get(evt);
      if (l) for (let i = 0; i < l.length; i++) {
        try {
          l[i](a, b, c, d);
        } catch (e) {
          console.error("listener", evt, e);
        }
      }
    },
    send(msg) {
    },
    // replaced by net.js: send a protocol message (array)
    act: {}
    // high level actions, filled by net.js / input.js (see PROTOCOL.md)
  };
  return G2;
}
var G = createState();
if (typeof window !== "undefined") window.G = G;

// shared/items.js
function itemDps(it) {
  return it.dmg ? (it.dmg[0] + it.dmg[1]) / 2 * it.spd : 0;
}
function itemScore(it, cls) {
  if (!it) return 0;
  if (it.cls && cls && it.cls !== cls) return -1;
  let s = itemDps(it) * 6 + (it.arm || 0) * 1.5 + it.rar * 4;
  const prim = cls ? CLASSES[cls].primary : null;
  for (const m of it.mods || []) {
    const k = m[0], v = m[1];
    if (k === "dmgPct") s += v * 1.2;
    else if (k === "flatDmg") s += v * 5;
    else if (k === "aspd") s += v * 1.1;
    else if (k === "crit") s += v * 1.6;
    else if (k === "critDmg") s += v * 0.4;
    else if (k === "hp") s += v * 0.5;
    else if (k === "armor") s += v * 1.2;
    else if (k === prim) s += v * 2.2;
    else if (k === "vit") s += v * 1.6;
    else if (k === "move") s += v * 1.2;
    else if (k === "cdr") s += v * 1.2;
    else if (k === "skill") s += 12;
    else s += v * 0.4;
  }
  if (it.u) s += 40;
  return s;
}
function lookOf(equip) {
  const g = (s) => equip[s];
  const b = (s) => g(s) ? BASES[g(s).base] : null;
  return [
    b("weapon") ? b("weapon").vis : "",
    b("weapon") ? b("weapon").tier : 0,
    g("weapon") ? g("weapon").rar : 0,
    b("helm") ? b("helm").vis : "",
    g("helm") ? g("helm").rar : 0,
    b("chest") ? b("chest").vis : "",
    b("chest") ? b("chest").tier : 0,
    g("chest") ? g("chest").rar : 0,
    b("offhand") ? b("offhand").vis : "",
    g("offhand") ? g("offhand").rar : 0,
    g("boots") && g("boots").u === "gloamstriders" ? 1 : 0
  ];
}

// client/src/net.js
var STEP = DT;
var HIST_SEC = 2.2;
var r2 = (v) => Math.round(v * 100) / 100;
function memStorage() {
  const m = /* @__PURE__ */ new Map();
  return { getItem: (k) => m.has(k) ? m.get(k) : null, setItem: (k, v) => {
    m.set(k, String(v));
  } };
}
function defaultStorage() {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.getItem("lh_chars");
      return localStorage;
    }
  } catch (e) {
  }
  return memStorage();
}
function randHex(bytes) {
  const a = new Uint8Array(bytes);
  if (globalThis.crypto && globalThis.crypto.getRandomValues) globalThis.crypto.getRandomValues(a);
  else for (let i = 0; i < bytes; i++) a[i] = Math.floor(Math.random() * 256);
  let s = "";
  for (let i = 0; i < bytes; i++) s += a[i].toString(16).padStart(2, "0");
  return s;
}
function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * t;
}
function createNet(G2, opts = {}) {
  const WSImpl = opts.WebSocketImpl || globalThis.WebSocket;
  const storage = opts.storage || defaultStorage();
  const clock = opts.clock || (() => performance.now() / 1e3);
  const world = G2.world;
  const stats = { connectFails: 0, drops: 0, rejects: 0, badMsgs: 0, snaps: 0, hardSnaps: 0, sent: 0 };
  let url2 = opts.url || "";
  let ws = null, closedByUs = false, retry = 0, retryTimer = null, pingTimer = null;
  let hello = null;
  let helloTries = 0;
  let seq = 0;
  const sentAt = /* @__PURE__ */ new Map();
  let rttMs = 0, offMs = null, jitterMs = 4, delayMs = 100;
  let lastSnapT = 0, lastFrame = 0;
  let lastMvSent = 0, lastCastSent = 0;
  const P = {
    x: 0,
    y: 0,
    path: null,
    pi: 0,
    dash: null,
    pending: null,
    dx: 0,
    dy: 0,
    // displayed (predicted) position
    speed: BASE_MOVE,
    lockUntil: 0,
    moveLock: false,
    acc: 0,
    debtX: 0,
    debtY: 0,
    bias: 0.02,
    graceUntil: 0,
    lastTp: -9,
    timers: [],
    hist: [],
    st: 0,
    ready: false,
    chanUntil: 0,
    chanMul: 1
  };
  const scratch = { x: 0, y: 0, path: null, pi: 0, dash: null };
  const scratchDash = { dx: 0, dy: 0, left: 0, speed: 0 };
  function resetPrediction(x, y) {
    P.x = P.dx = x;
    P.y = P.dy = y;
    P.path = null;
    P.pi = 0;
    P.dash = null;
    P.pending = null;
    P.debtX = P.debtY = 0;
    P.timers.length = 0;
    P.hist.length = 0;
    P.acc = 0;
    P.lockUntil = 0;
    P.ready = true;
  }
  function shiftHist(ax, ay) {
    const h = P.hist;
    for (let i = 0; i < h.length; i++) {
      h[i].x += ax;
      h[i].y += ay;
    }
  }
  function histAt(t) {
    const h = P.hist;
    const n = h.length;
    if (!n) return [P.dx, P.dy, 0, 0];
    if (t <= h[0].t) return [h[0].x, h[0].y, 0, 0];
    if (t >= h[n - 1].t) return [h[n - 1].x, h[n - 1].y, 0, 0];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      const m = lo + hi >> 1;
      if (h[m].t <= t) lo = m;
      else hi = m;
    }
    const a = h[lo], b = h[hi];
    if (b.jump) return [a.x, a.y, 0, 0];
    const span = b.t - a.t;
    const u = span > 1e-6 ? (t - a.t) / span : 0;
    return [a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, span > 1e-6 ? (b.x - a.x) / span : 0, span > 1e-6 ? (b.y - a.y) / span : 0];
  }
  function canWalk(t) {
    if (P.st & (ST.DEAD | ST.STUN | ST.ROOT | ST.DOWNED)) return false;
    if (t < P.lockUntil && !P.moveLock) return false;
    return true;
  }
  function simSpeed(t) {
    return P.speed;
  }
  function runTimers(t) {
    const tm = P.timers;
    for (let i = 0; i < tm.length; i++) {
      if (tm[i].t <= t) {
        const f = tm[i].fn;
        tm.splice(i, 1);
        i--;
        f();
      }
    }
  }
  function simStep(t) {
    runTimers(t + STEP * 0.5);
    if (P.st & (ST.DEAD | ST.DOWNED)) {
      P.path = null;
      P.pending = null;
      P.dash = null;
      return;
    }
    if (P.dash) {
      dashStep(world, P, STEP, PLAYER_R);
      return;
    }
    if (!canWalk(t)) return;
    if (P.pending) {
      P.path = P.pending;
      P.pi = 0;
      P.pending = null;
    }
    if (P.path) followPath(world, P, simSpeed(t), STEP, PLAYER_R);
  }
  function displayStep(t, frac) {
    scratch.x = P.x;
    scratch.y = P.y;
    scratch.path = P.path;
    scratch.pi = P.pi;
    scratch.dash = null;
    if (frac > 1e-5) {
      if (P.st & (ST.DEAD | ST.DOWNED)) {
      } else if (P.dash) {
        scratchDash.dx = P.dash.dx;
        scratchDash.dy = P.dash.dy;
        scratchDash.left = P.dash.left;
        scratchDash.speed = P.dash.speed;
        scratch.dash = scratchDash;
        dashStep(world, scratch, frac, PLAYER_R);
      } else if (canWalk(t)) {
        if (!scratch.path && P.pending) {
          scratch.path = P.pending;
          scratch.pi = 0;
        }
        if (scratch.path) followPath(world, scratch, simSpeed(t), frac, PLAYER_R);
      }
    }
    P.dx = scratch.x;
    P.dy = scratch.y;
  }
  function applyDebt(dt) {
    const d = Math.hypot(P.debtX, P.debtY);
    if (d < 1e-4) return;
    const k = d < 0.02 ? 1 : 1 - Math.exp(-dt * P.debtGain);
    let ax = P.debtX * k, ay = P.debtY * k;
    if (boxBlocked(world, P.x + ax, P.y + ay, PLAYER_R)) {
      if (!boxBlocked(world, P.x + ax, P.y, PLAYER_R)) ay = 0;
      else if (!boxBlocked(world, P.x, P.y + ay, PLAYER_R)) ax = 0;
      else {
        P.debtX = P.debtY = 0;
        return;
      }
    }
    P.x += ax;
    P.y += ay;
    P.debtX -= P.debtX * k;
    P.debtY -= P.debtY * k;
    shiftHist(ax, ay);
  }
  function commit() {
    if (!P.ready) return;
    if (P.dash && scratch.dash) P.dash.left = scratchDash.left;
    else if (P.dash && P.acc > 0) {
      if (!scratch.dash) P.dash = null;
    }
    if (scratch.path === P.path && P.path) P.pi = scratch.pi;
    else if (P.path && !scratch.path && P.acc > 0) {
      P.path = null;
      P.pi = 0;
    }
    P.x = P.dx;
    P.y = P.dy;
    P.acc = 0;
  }
  function hardSet(x, y, keepPath) {
    const ax = x - P.x, ay = y - P.y;
    P.x = x;
    P.y = y;
    P.dx += ax;
    P.dy += ay;
    P.debtX = P.debtY = 0;
    P.dash = null;
    if (!keepPath) {
      P.path = null;
      P.pending = null;
    }
    P.hist.length = 0;
  }
  function predict(now, dt) {
    const me = G2.me;
    if (!me || !P.ready) return;
    const px = P.dx, py = P.dy;
    applyDebt(dt);
    P.acc += dt;
    let n = 0;
    while (P.acc >= STEP) {
      simStep(now - P.acc);
      P.acc -= STEP;
      if (++n > 32) {
        P.acc = 0;
        break;
      }
    }
    displayStep(now, P.acc);
    const h = P.hist;
    const jump = Math.hypot(P.dx - px, P.dy - py) > 2.2;
    h.push({ t: now, x: P.dx, y: P.dy, jump });
    while (h.length > 2 && h[0].t < now - HIST_SEC) h.shift();
    me.x = P.dx;
    me.y = P.dy;
    if (dt > 1e-4 && !jump) {
      const vx = (P.dx - px) / dt, vy = (P.dy - py) / dt;
      me.vx = vx;
      me.vy = vy;
      const sp = Math.hypot(vx, vy);
      me.moving = sp > 0.5;
      if (sp > 1 && !(me.act && now - me.act.t0 < me.act.dur)) me.f = lerpAngle(me.f || 0, Math.atan2(vy, vx), Math.min(1, dt * 16));
    } else if (dt > 1e-4) {
      me.vx = 0;
      me.vy = 0;
    }
  }
  function reconcile(self, tr, selfTp) {
    const sx = self[0], sy = self[1];
    const ack = self[5], age = self[6];
    P.speed = self[7] || BASE_MOVE;
    P.st = self[4] | 0;
    const lockMs = self[8] || 0;
    if (!P.ready) {
      resetPrediction(sx, sy);
      return;
    }
    const rtt = rttMs / 1e3;
    if (lockMs <= 0 && P.lockUntil > tr && tr - lastCastSent > rtt + 0.2) P.lockUntil = tr;
    else if (lockMs > 0 && P.lockUntil < tr && tr - lastCastSent > rtt + 0.2) P.lockUntil = tr + Math.max(0, lockMs / 1e3 - rtt * 0.5);
    for (const k of sentAt.keys()) {
      if (k < ack - 8) sentAt.delete(k);
      else break;
    }
    let tCmp;
    const ts = sentAt.get(ack);
    if (ts !== void 0 && age < 1500) tCmp = ts + age / 1e3 + P.bias;
    else tCmp = tr - rtt - 0.03;
    if (tCmp > tr) tCmp = tr;
    const hv = histAt(tCmp);
    let ex = sx - hv[0], ey = sy - hv[1];
    const d = Math.hypot(ex, ey);
    if (selfTp) {
      if (d > 0.6) {
        hardSet(sx, sy, false);
        stats.hardSnaps++;
      }
      P.graceUntil = tr + 0.25;
      return;
    }
    if (tr < P.graceUntil) {
      if (d > 9) {
        hardSet(sx, sy, false);
        stats.hardSnaps++;
      }
      return;
    }
    if (d > 3) {
      stats.hardSnaps++;
      const nx = P.x + ex, ny = P.y + ey;
      if (boxBlocked(world, nx, ny, PLAYER_R)) hardSet(sx, sy, false);
      else {
        P.x = nx;
        P.y = ny;
        P.debtX = P.debtY = 0;
        shiftHist(ex, ey);
      }
      return;
    }
    const sp = Math.hypot(hv[2], hv[3]);
    P.debtGain = 12;
    if (sp > 1.5) {
      const ux = hv[2] / sp, uy = hv[3] / sp;
      const along = ex * ux + ey * uy;
      const cx = ex - along * ux, cy = ey - along * uy;
      P.bias = clamp(P.bias + clamp(along / sp, -0.05, 0.05) * 0.04, -0.06, 0.14);
      const dead = 0.22;
      const al = Math.abs(along) <= dead ? 0 : along - Math.sign(along) * dead;
      P.debtX = cx + ux * al * 0.5;
      P.debtY = cy + uy * al * 0.5;
      P.debtGain = 8;
    } else if (d < 0.04) {
      P.debtX = P.debtY = 0;
    } else {
      P.debtX = ex;
      P.debtY = ey;
    }
  }
  function rawSend(m) {
    if (ws && ws.readyState === 1) {
      try {
        ws.send(JSON.stringify(m));
        stats.sent++;
        return true;
      } catch (e) {
      }
    }
    return false;
  }
  G2.send = rawSend;
  function scheduleRetry() {
    if (retryTimer || closedByUs) return;
    const wait = Math.min(5e3, 400 * Math.pow(1.8, retry++));
    retryTimer = setTimeout(() => {
      retryTimer = null;
      open();
    }, wait);
  }
  function open() {
    if (ws || closedByUs) return;
    let sock;
    try {
      sock = new WSImpl(url2);
    } catch (e) {
      stats.connectFails++;
      scheduleRetry();
      return;
    }
    ws = sock;
    let opened = false;
    sock.onopen = () => {
      if (ws !== sock) return;
      opened = true;
      G2.connected = true;
      retry = 0;
      G2.emit("connected");
      if (hello) {
        helloTries = 0;
        rawSend(["hello", hello]);
      }
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = setInterval(sendPing, 2e3);
      sendPing();
    };
    sock.onmessage = (ev) => {
      if (ws !== sock) return;
      let m;
      try {
        m = JSON.parse(typeof ev.data === "string" ? ev.data : String(ev.data));
      } catch (e) {
        stats.badMsgs++;
        return;
      }
      if (!Array.isArray(m)) {
        stats.badMsgs++;
        return;
      }
      try {
        handle(m);
      } catch (e) {
        stats.badMsgs++;
        if (opts.onError) opts.onError(e, m);
        else console.error("net handle", m && m[0], e);
      }
    };
    sock.onerror = () => {
    };
    sock.onclose = () => {
      if (ws !== sock) return;
      ws = null;
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
      const wasJoined = G2.joined;
      G2.connected = false;
      G2.joined = false;
      if (!opened) stats.connectFails++;
      else if (!closedByUs) stats.drops++;
      G2.emit("disconnected", wasJoined);
      if (!closedByUs) scheduleRetry();
    };
  }
  function sendPing() {
    rawSend(["ping", Math.round(clock() * 1e3)]);
  }
  function close() {
    closedByUs = true;
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    if (ws) {
      try {
        ws.close();
      } catch (e) {
      }
    }
  }
  function knownChars() {
    try {
      const a = JSON.parse(storage.getItem("lh_chars") || "[]");
      return Array.isArray(a) ? a : [];
    } catch (e) {
      return [];
    }
  }
  function saveChars(a) {
    try {
      storage.setItem("lh_chars", JSON.stringify(a.slice(0, 12)));
    } catch (e) {
    }
  }
  function tokenFor(name, cls) {
    const list = knownChars();
    const key = String(name).toLowerCase();
    let c = list.find((e) => e && String(e.name).toLowerCase() === key);
    if (!c) {
      c = { name, cls, token: randHex(16), level: 1 };
      list.unshift(c);
      saveChars(list);
    }
    return c.token;
  }
  function rememberChar(ch) {
    const list = knownChars();
    const key = String(ch.name).toLowerCase();
    const i = list.findIndex((e) => e && String(e.name).toLowerCase() === key);
    if (i < 0) return;
    const c = list[i];
    c.name = ch.name;
    c.cls = ch.cls;
    c.level = ch.level;
    list.splice(i, 1);
    list.unshift(c);
    saveChars(list);
  }
  function forgetChar(name) {
    const key = String(name).toLowerCase();
    saveChars(knownChars().filter((e) => e && String(e.name).toLowerCase() !== key));
  }
  function clearWorld() {
    for (const e of G2.entities.values()) G2.emit("remove", e);
    G2.entities.clear();
    G2.projectiles.clear();
    G2.me = null;
    G2.boss = null;
    G2.partyPos.clear();
    P.ready = false;
    lastSnapT = 0;
    offMs = null;
  }
  function addEntity(a, t, now) {
    let e = G2.entities.get(a.id);
    if (e) {
      const keepX = e.x, keepY = e.y, keepF = e.f;
      Object.assign(e, a);
      if (e.id === G2.myId) {
        e.x = keepX;
        e.y = keepY;
        e.f = keepF;
      } else pushSample(e, t, a.x, a.y, a.f || 0);
      e.dead = !!(e.st & ST.DEAD);
      return e;
    }
    e = a;
    e.f = e.f || 0;
    e.vx = 0;
    e.vy = 0;
    e.moving = false;
    e.act = null;
    e.hitT = -9;
    e.hitDir = 0;
    e.dead = !!(e.st & ST.DEAD);
    e.deadT = e.dead ? now - 5 : 0;
    e.born = now;
    e._buf = [{ t, x: e.x, y: e.y, f: e.f }];
    G2.entities.set(e.id, e);
    if (e.id === G2.myId) {
      G2.me = e;
      e.me = true;
      syncMe();
    }
    if (e.k === "m" && e.el === 3) G2.boss = { id: e.id, hp: e.hp, mhp: e.mhp, phase: G2.boss && G2.boss.phase || 1, name: e.n || (MONSTERS[e.t] ? MONSTERS[e.t].name : "Boss") };
    G2.emit("add", e);
    return e;
  }
  function pushSample(e, t, x, y, f) {
    const b = e._buf;
    const last = b[b.length - 1];
    if (last && t - last.t > 80) b.push({ t: t - 50, x: last.x, y: last.y, f: last.f });
    b.push({ t, x, y, f });
    if (b.length > 40) b.splice(0, b.length - 40);
  }
  function syncMe() {
    const me = G2.me, c = G2.char;
    if (!me || !c) return;
    me.l = c.level;
    if (c.stats) {
      me.mhp = c.stats.hp;
      me.mmp = c.stats.mp;
    }
  }
  function interpolate(now) {
    if (offMs === null) return;
    const rt = now * 1e3 + offMs - delayMs;
    const starvedT = lastSnapT;
    for (const e of G2.entities.values()) {
      if (e.me) continue;
      const b = e._buf;
      if (!b || !b.length) continue;
      while (b.length > 2 && b[1].t <= rt) b.shift();
      const a = b[0];
      let x = a.x, y = a.y, f = a.f, vx = 0, vy = 0;
      if (b.length >= 2) {
        const c = b[1];
        const span = c.t - a.t;
        if (rt <= a.t) {
        } else if (rt < c.t) {
          const u = (rt - a.t) / span;
          x = a.x + (c.x - a.x) * u;
          y = a.y + (c.y - a.y) * u;
          f = lerpAngle(a.f, c.f, u);
          vx = (c.x - a.x) / span * 1e3;
          vy = (c.y - a.y) / span * 1e3;
        } else {
          x = c.x;
          y = c.y;
          f = c.f;
          const over = rt - c.t;
          if (starvedT <= c.t + 1 && over < 100 && span <= 110) {
            vx = (c.x - a.x) / span * 1e3;
            vy = (c.y - a.y) / span * 1e3;
            x += vx * over / 1e3;
            y += vy * over / 1e3;
          }
        }
      }
      e.x = x;
      e.y = y;
      e.f = f;
      e.vx = vx;
      e.vy = vy;
      e.moving = vx * vx + vy * vy > 0.2;
    }
  }
  function stepProjectiles(now, dt) {
    for (const p of G2.projectiles.values()) {
      let d = dt;
      if (p.lead > 0) {
        const ex = Math.min(p.lead, dt * 0.6);
        p.lead -= ex;
        d += ex;
      }
      if (p.homing) {
        const tg = G2.entities.get(p.homing);
        if (tg && !tg.dead) {
          const sp = Math.hypot(p.vx, p.vy) || 1;
          const dx = tg.x - p.x, dy = tg.y - p.y;
          const dd = Math.hypot(dx, dy) || 1;
          const want = Math.atan2(dy, dx), cur = Math.atan2(p.vy, p.vx);
          const a = lerpAngle(cur, want, Math.min(1, d * (p.turn || 2.2)));
          p.vx = Math.cos(a) * sp;
          p.vy = Math.sin(a) * sp;
        }
      }
      p.x += p.vx * d;
      p.y += p.vy * d;
      if (now > p.die) G2.projectiles.delete(p.id);
    }
  }
  function onEvent(ev, t, now) {
    const type = ev[0];
    switch (type) {
      case "cast": {
        const e = G2.entities.get(ev[1]);
        if (e) {
          if (e.me && e.act && e.act.key === ev[2] && now - e.act.t0 < 0.7) break;
          e.act = { type: "cast", key: ev[2], t0: now, dur: ev[6] || 0.4, dir: ev[3], tx: ev[4], ty: ev[5] };
        }
        break;
      }
      case "matk": {
        const e = G2.entities.get(ev[1]);
        if (e) e.act = { type: "matk", key: ev[2], t0: now, dur: ev[6] || 0.4, dir: ev[3], tx: ev[4], ty: ev[5] };
        break;
      }
      case "hit": {
        const e = G2.entities.get(ev[1]);
        if (e && ev[2] > 0 && !(ev[3] & (HF.HEAL | HF.DODGE | HF.MANA))) {
          e.hitT = now;
          const s = G2.entities.get(ev[4]);
          if (s) e.hitDir = Math.atan2(e.y - s.y, e.x - s.x);
        }
        break;
      }
      case "die": {
        const e = G2.entities.get(ev[1]);
        if (e && !e.dead) {
          e.dead = true;
          e.deadT = now;
          e.st |= ST.DEAD;
        }
        break;
      }
      case "rez": {
        const e = G2.entities.get(ev[1]);
        if (e) {
          e.dead = false;
          e.st &= ~ST.DEAD;
        }
        break;
      }
      case "lvl": {
        const e = G2.entities.get(ev[1]);
        if (e) e.l = ev[2];
        break;
      }
      case "look": {
        const e = G2.entities.get(ev[1]);
        if (e && Array.isArray(ev[2])) e.look = ev[2];
        break;
      }
      case "proj": {
        const lead = Math.min(0.12, rttMs / 2e3);
        G2.projectiles.set(ev[1], { id: ev[1], kind: ev[2], x: ev[3], y: ev[4], vx: ev[5], vy: ev[6], ttl: ev[7], owner: ev[8], homing: ev[9] || 0, born: now, die: now + (ev[7] || 2) + 0.25, lead });
        break;
      }
      case "pend":
        G2.projectiles.delete(ev[1]);
        break;
      case "tp": {
        const e = G2.entities.get(ev[1]);
        if (e && !e.me) {
          e._buf = [{ t, x: ev[4], y: ev[5], f: e.f }];
          e.x = ev[4];
          e.y = ev[5];
        }
        break;
      }
      case "boss": {
        if (ev[1] === "phase" && G2.boss) G2.boss.phase = ev[2];
        else if (ev[1] === "reset" && G2.boss) G2.boss.phase = 1;
        break;
      }
      default:
        break;
    }
    G2.emit("ev", ev);
  }
  function onSnap(m) {
    const now = clock();
    const t = m[1], self = m[2], adds = m[3] || [], upds = m[4] || [], rems = m[5] || [], evs = m[6] || [];
    stats.snaps++;
    const sample = t - now * 1e3;
    if (offMs === null) offMs = sample;
    else {
      const dev = sample - offMs;
      jitterMs += (Math.abs(dev) - jitterMs) * 0.05;
      offMs += dev * (dev > 0 ? 0.25 : 0.03);
    }
    delayMs += (clamp(75 + jitterMs * 2.5, 85, 260) - delayMs) * 0.1;
    lastSnapT = t;
    for (let i = 0; i < adds.length; i++) addEntity(adds[i], t, now);
    if (self && !G2.me && G2.myId) {
      const c = G2.char || {};
      addEntity({ id: G2.myId, k: "p", n: c.name || "", c: c.cls || "warden", l: c.level || 1, x: self[0], y: self[1], f: 0, hp: self[2], mhp: c.stats && c.stats.hp || self[2], st: self[4], pid: 0, look: G2.inv ? lookOf(G2.inv.equip || {}) : [] }, t, now);
    }
    for (let i = 0; i < upds.length; i++) {
      const u = upds[i];
      const e = G2.entities.get(u[0]);
      if (!e) continue;
      if (e.me) continue;
      e.hp = u[4];
      const st = u[5] | 0;
      if (st & ST.DEAD && !e.dead) {
        e.dead = true;
        e.deadT = now;
      } else if (!(st & ST.DEAD) && e.dead) e.dead = false;
      e.st = st;
      if (!e.me) pushSample(e, t, u[1], u[2], u[3]);
    }
    let selfTp = false;
    for (let i = 0; i < evs.length; i++) {
      const ev = evs[i];
      if (ev[0] === "tp" && ev[1] === G2.myId) {
        if (!(now - P.lastTp < 1.2 && Math.hypot(P.dx - ev[4], P.dy - ev[5]) < 4)) selfTp = true;
      }
      onEvent(ev, t, now);
    }
    if (self && G2.me) {
      const me = G2.me;
      const wasDead = G2.dead;
      me.hp = self[2];
      me.mp = self[3];
      me.st = self[4] | 0;
      me.speed = self[7];
      me.lock = self[8];
      const dead = !!(me.st & (ST.DEAD | ST.DOWNED));
      me.dead = dead;
      reconcile(self, now, selfTp);
      if (dead !== wasDead) {
        G2.dead = dead;
        if (dead) {
          me.deadT = now;
          G2.emit("dead");
        } else G2.emit("alive");
      }
    }
    for (let i = 0; i < rems.length; i++) {
      const e = G2.entities.get(rems[i]);
      if (!e) continue;
      G2.entities.delete(rems[i]);
      if (G2.boss && G2.boss.id === e.id) G2.boss = null;
      G2.emit("remove", e);
    }
  }
  function handle(m) {
    switch (m[0]) {
      case "snap":
        onSnap(m);
        break;
      case "welcome": {
        const w = m[1] || {};
        clearWorld();
        G2.myId = w.id;
        G2.realm = w.realm || "main";
        G2.char = w.char || null;
        G2.inv = w.inv || null;
        G2.party = null;
        G2.trade = null;
        G2.invites.length = 0;
        G2.tradeReqs.length = 0;
        G2.dead = false;
        G2.cds = {};
        G2.joined = true;
        helloTries = 0;
        if (G2.char) rememberChar(G2.char);
        G2.emit("join");
        G2.emit("char");
        G2.emit("inv");
        break;
      }
      case "reject": {
        stats.rejects++;
        const reason = m[1] || "refused";
        if (G2.joined) {
          closedByUs = true;
          G2.emit("reject", reason);
          G2.emit("sys", String(reason), "warn");
          break;
        }
        if (hello && hello._auto && helloTries < 4) {
          helloTries++;
          setTimeout(() => {
            if (hello && !G2.joined) rawSend(["hello", hello]);
          }, 700);
          stats.rejects--;
          break;
        }
        G2.emit("reject", reason);
        G2.emit("sys", String(reason), "warn");
        break;
      }
      case "char": {
        const prev = G2.char;
        G2.char = m[1];
        syncMe();
        if (prev && G2.char && prev.level !== G2.char.level) rememberChar(G2.char);
        G2.emit("char");
        if (prev && G2.char && G2.char.level > prev.level && prev.name === G2.char.name) G2.emit("levelup", G2.char.level);
        break;
      }
      case "gx": {
        const c = G2.char;
        if (c) {
          c.xp = m[1];
          c.gold = m[2];
          c.flasks = m[3];
          G2.emit("char");
        }
        break;
      }
      case "inv": {
        G2.inv = m[1];
        if (G2.me && G2.inv && G2.inv.equip) {
          const lk = lookOf(G2.inv.equip);
          if (!G2.me.look || lk.join() !== G2.me.look.join()) {
            G2.me.look = lk;
            G2.emit("ev", ["look", G2.myId, lk]);
          }
        }
        G2.emit("inv");
        break;
      }
      case "cd": {
        const now = clock();
        const dur = (m[2] || 0) / 1e3;
        G2.cds[m[1]] = { end: now + dur - Math.min(0.1, rttMs / 2e3), dur };
        G2.emit("cd", m[1]);
        break;
      }
      case "chat": {
        const c = m[1] || {};
        c.t = clock();
        G2.chatLog.push(c);
        if (G2.chatLog.length > 200) G2.chatLog.splice(0, G2.chatLog.length - 200);
        G2.emit("chat", c);
        break;
      }
      case "sys":
        G2.emit("sys", m[1], m[2] || "info");
        break;
      case "party": {
        G2.party = m[1] || null;
        if (G2.party) G2.invites.length = 0;
        else G2.partyPos.clear();
        G2.emit("party");
        break;
      }
      case "pinv": {
        if (!G2.invites.some((i) => i.id === m[1])) G2.invites.push({ id: m[1], name: m[2] });
        G2.emit("pinv", m[1], m[2]);
        break;
      }
      case "pm": {
        const seen = /* @__PURE__ */ new Set();
        for (const r of m[1] || []) {
          seen.add(r[0]);
          G2.partyPos.set(r[0], { x: r[1], y: r[2], hp: r[3], mhp: r[4], lvl: r[5], zone: r[6] });
        }
        for (const k of [...G2.partyPos.keys()]) if (!seen.has(k)) G2.partyPos.delete(k);
        break;
      }
      case "trade": {
        G2.trade = m[1] || null;
        if (G2.trade) G2.tradeReqs.length = 0;
        G2.emit("trade");
        break;
      }
      case "treq": {
        if (!G2.tradeReqs.some((i) => i.id === m[1])) G2.tradeReqs.push({ id: m[1], name: m[2] });
        G2.emit("treq", m[1], m[2]);
        break;
      }
      case "dialog":
        G2.emit("dialog", m[1], m[2]);
        break;
      case "inspect":
        G2.emit("inspect", m[1]);
        break;
      case "pong": {
        const r = clock() * 1e3 - m[1];
        if (r >= 0 && r < 5e3) {
          rttMs = rttMs ? rttMs + (r - rttMs) * 0.3 : r;
          G2.ping = Math.round(rttMs);
        }
        break;
      }
      case "film":
        G2.emit("film", m[1], m[2]);
        break;
      default:
        break;
    }
  }
  const act = G2.act;
  act.join = (name, cls, extra) => {
    name = String(name || "").trim();
    hello = Object.assign({ name, cls, token: extra && extra.token || tokenFor(name, cls) }, extra || {});
    Object.defineProperty(hello, "_auto", { value: false, writable: true, enumerable: false });
    closedByUs = false;
    if (ws && ws.readyState === 1) rawSend(["hello", hello]);
    else open();
    const once = G2.on("join", () => {
      hello._auto = true;
      G2.off("join", once);
    });
  };
  act.knownChars = knownChars;
  act.forgetChar = forgetChar;
  function sendPath(path, now) {
    const flat = [];
    const pts = [];
    for (let i = 0; i < path.length && i < 16; i++) {
      const x = r2(path[i][0]), y = r2(path[i][1]);
      flat.push(x, y);
      pts.push([x, y]);
    }
    seq++;
    sentAt.set(seq, now);
    lastMvSent = now;
    rawSend(["mv", seq, flat]);
    commit();
    if (now < P.lockUntil || P.dash) {
      P.pending = pts;
      P.path = null;
    } else {
      P.path = pts;
      P.pi = 0;
      P.pending = null;
    }
  }
  act.moveTo = (x, y, o) => {
    if (!G2.me || !P.ready || G2.dead || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const now = clock();
    if (!(o && o.force) && now - lastMvSent < 0.095) return false;
    const path = findPath(world, P.dx, P.dy, x, y, o && o.maxNodes || 4e3, PLAYER_R) || [[x, y]];
    sendPath(path, now);
    return true;
  };
  act.movePath = (path) => {
    if (!G2.me || !P.ready || G2.dead || !path || !path.length) return false;
    sendPath(path, clock());
    return true;
  };
  act.stop = () => {
    if (!G2.me || !P.ready) return;
    if (!P.path && !P.pending) return;
    seq++;
    sentAt.set(seq, clock());
    rawSend(["stop", seq]);
    commit();
    P.path = null;
    P.pending = null;
  };
  act.isMoving = () => !!(P.path || P.pending || P.dash);
  act.locked = () => clock() < P.lockUntil;
  act.skillOfSlot = (slot) => {
    const c = G2.char;
    if (!c) return null;
    const id = CLASSES[c.cls].skills[slot];
    return id ? SKILLS[id] && Object.assign({ id }, SKILLS[id]) : null;
  };
  act.canCast = (id) => {
    const c = G2.char, me = G2.me;
    if (!c || !me || !P.ready) return "notready";
    const sk = SKILLS[id];
    if (!sk) return "unknown";
    if (G2.dead) return "dead";
    const rank = c.skills && c.skills[id] || 0;
    if (rank <= 0) return "unlearned";
    const now = clock();
    if (now < P.lockUntil + 0.012 || P.dash) return "busy";
    if (P.st & ST.STUN) return "stunned";
    const cd = G2.cds[id];
    if (cd && now < cd.end) return "cooldown";
    if ((me.mp || 0) < sk.cost) return "spirit";
    return "";
  };
  act.castSkill = (id, tx, ty, targetId) => {
    const why = act.canCast(id);
    if (why) return false;
    const c = G2.char, me = G2.me, sk = SKILLS[id];
    if (!Number.isFinite(tx) || !Number.isFinite(ty)) {
      tx = P.dx + Math.cos(me.f || 0);
      ty = P.dy + Math.sin(me.f || 0);
    }
    const now = clock();
    tx = r2(tx);
    ty = r2(ty);
    seq++;
    sentAt.set(seq, now);
    lastCastSent = now;
    rawSend(["sk", seq, id, tx, ty, targetId | 0]);
    const aps = c.stats && c.stats.aps || 1;
    const lock = skillLock(sk, aps), cast = skillCast(sk, aps) || 0;
    const dir = Math.atan2(ty - P.dy, tx - P.dx);
    commit();
    if (P.path) {
      P.pending = P.path.slice(P.pi);
      P.path = null;
      P.pi = 0;
    }
    if (sk.kind === "channel") {
      P.path = P.pending;
      P.pi = 0;
      P.pending = null;
      P.lockUntil = now;
    } else P.lockUntil = now + lock;
    P.moveLock = false;
    if (sk.cd) {
      const cdr = clamp((c.stats && c.stats.cdr || 0) / 100, 0, 0.75);
      G2.cds[id] = { end: now + sk.cd * (1 - cdr), dur: sk.cd * (1 - cdr) };
    }
    if (sk.cost) me.mp = Math.max(0, (me.mp || 0) - sk.cost);
    if (sk.kind === "dash") {
      P.graceUntil = Math.max(P.graceUntil, now + cast + sk.range / sk.speed + rttMs / 1e3 + 0.3);
      P.timers.push({ t: now + cast, fn: () => {
        P.dash = { dx: Math.cos(dir), dy: Math.sin(dir), left: dashLen(sk, tx, ty), speed: sk.speed };
      } });
    } else if (sk.kind === "blink") {
      P.graceUntil = Math.max(P.graceUntil, now + cast + rttMs / 1e3 + 0.3);
      P.timers.push({ t: now + cast, fn: () => {
        const d = blinkDest(world, P.x, P.y, tx, ty, sk.range, PLAYER_R);
        P.x = d[0];
        P.y = d[1];
        P.lastTp = clock();
      } });
    } else if (sk.kind === "melee" && sk.lunge) {
      P.graceUntil = Math.max(P.graceUntil, now + lock + rttMs / 1e3 + 0.2);
    }
    me.act = { type: "cast", key: id, t0: now, dur: lock, dir, tx, ty };
    me.f = dir;
    G2.emit("localcast", id, dir, tx, ty, lock);
    return true;
  };
  function dashLen(sk, tx, ty) {
    return clamp(Math.hypot(tx - P.x, ty - P.y), sk.evade ? 3 : 4, sk.range);
  }
  act.castSlot = (slot, tx, ty, targetId) => {
    const c = G2.char;
    if (!c) return false;
    const id = CLASSES[c.cls].skills[slot];
    if (!id) return false;
    if (tx === void 0) {
      tx = G2.mouse.wx;
      ty = G2.mouse.wy;
      targetId = G2.mouse.hover;
    }
    return act.castSkill(id, tx, ty, targetId);
  };
  act.pick = (id) => rawSend(["pick", id]);
  act.flask = () => {
    const c = G2.char;
    if (!c || !G2.me || G2.dead || !(c.flasks > 0)) return false;
    const now = clock();
    const cd = G2.cds.flask;
    if (cd && now < cd.end) return false;
    G2.cds.flask = { end: now + FLASK_CD, dur: FLASK_CD };
    return rawSend(["use", "flask"]);
  };
  act.equip = (i) => rawSend(["equip", i]);
  act.unequip = (slot) => rawSend(["unequip", slot]);
  act.drop = (i) => rawSend(["dropi", i]);
  act.swap = (a, b) => rawSend(["swap", a, b]);
  act.sell = (i) => rawSend(["sell", i]);
  act.buyFlask = (n) => rawSend(["buy", "flask", n || 1]);
  act.gamble = (slot) => rawSend(["gamble", slot]);
  act.reforge = (i) => rawSend(["reforge", i]);
  act.heal = () => rawSend(["heal"]);
  act.respec = () => rawSend(["respec"]);
  act.skillUp = (id) => rawSend(["skillup", id]);
  act.attr = (key, n) => rawSend(["attr", key, n || 1]);
  act.talent = (tier, choice) => rawSend(["talent", tier, choice]);
  act.chat = (ch, text, to) => rawSend(to ? ["chat", ch, String(text).slice(0, 200), to] : ["chat", ch, String(text).slice(0, 200)]);
  act.party = (op, arg2) => {
    if (op === "accept" || op === "decline") {
      const i = G2.invites.findIndex((v) => v.id === arg2);
      if (i >= 0) G2.invites.splice(i, 1);
    }
    return rawSend(arg2 === void 0 ? ["party", op] : ["party", op, arg2]);
  };
  act.trade = (op, arg2) => {
    if (op === "accept" || op === "decline") {
      const i = G2.tradeReqs.findIndex((v) => v.id === arg2);
      if (i >= 0) G2.tradeReqs.splice(i, 1);
    }
    return rawSend(arg2 === void 0 ? ["trade", op] : ["trade", op, arg2]);
  };
  act.waypoint = (id) => {
    P.graceUntil = clock() + 0.3;
    return rawSend(["wp", id]);
  };
  act.recall = () => {
    if (P.path || P.pending) act.stop();
    return rawSend(["recall"]);
  };
  act.respawn = () => rawSend(["respawn"]);
  act.revive = (id) => rawSend(["revive", id]);
  act.inspect = (id) => rawSend(["inspect", id]);
  act.film = (scene) => rawSend(["film", "scene", scene]);
  act.talk = (npcKey) => rawSend(["talk", npcKey]);
  function frame(now) {
    if (now === void 0) now = clock();
    let dt = lastFrame ? now - lastFrame : 0;
    lastFrame = now;
    if (dt < 0) dt = 0;
    if (dt > 1.5) dt = 1.5;
    G2.now = now;
    if (!G2.joined) return;
    predict(now, dt);
    interpolate(now);
    stepProjectiles(now, dt);
    if (G2.boss) {
      const b = G2.entities.get(G2.boss.id);
      if (b) {
        G2.boss.hp = b.hp;
        G2.boss.mhp = b.mhp;
      }
    }
    if (G2.me) {
      const z = world.zoneAt(G2.me.x, G2.me.y);
      if (z !== G2.zone) {
        G2.zone = z;
        G2.emit("zone", z);
      }
    }
  }
  return {
    frame,
    open,
    close,
    stats,
    P,
    connect(u) {
      if (u) url2 = u;
      closedByUs = false;
      open();
    },
    get rtt() {
      return rttMs;
    },
    get delay() {
      return delayMs;
    },
    get offset() {
      return offMs;
    },
    setUrl(u) {
      url2 = u;
    },
    drop() {
      if (ws) {
        try {
          ws.close();
        } catch (e) {
        }
      }
    },
    // simulate a lost connection (auto-reconnects)
    debug: () => ({ rttMs, offMs, jitterMs, delayMs, bias: P.bias, hardSnaps: stats.hardSnaps })
  };
}

// shared/brain.js
var RIVER_Y2 = 267;
var ABBEY_Y2 = 150;
var SAY = ["The fire holds.", "Anyone for the Abbey?", "Mind the bloats.", "Selling. Back soon.", "Good hunting.", "Stay in the light."];
function createBrain(G2, opts = {}) {
  const style = opts.style || "bot";
  const film = style === "film";
  const world = G2.world;
  const act = G2.act;
  const rnd = mulberry32((opts.seed || 1) * 7919 + 13);
  const B = { kills: 0, loot: 0, deaths: 0, trips: 0, mode: "out", tick, stayNear: opts.stayNear || null, autoEquip: true, note: "" };
  let nextThink = 0, nextAdmin = 0, respawnAt = 0;
  let killsOut = 0, recallUntil = 0, recallTries = 0, townStep = 0, townWait = 0;
  let goal = null, lastMove = 0;
  let stuckT = 0, stuckX = 0, stuckY = 0, stuckN = 0;
  let camp = null;
  const visited = /* @__PURE__ */ new Map();
  const badLoot = /* @__PURE__ */ new Map();
  const dangers = [];
  let eclipse = null;
  let invDirty = true, lastSay = 0, lootSince = 0, lootId = 0;
  let wantRevive = 0, dry = 0;
  let opener = [], openerUntil = 0;
  const OPENERS = { kindler: ["sunfall", "lance", "hearth", "flare", "sunfall"], warden: ["charge", "quake", "rally", "whirl"], nightjar: ["mark", "barrage", "volley", "snare"] };
  const leashA = (opts.seed || 0) * 2.4 % 6.283;
  G2.on("ev", (ev) => {
    const now = G2.now;
    switch (ev[0]) {
      case "die":
        if (ev[2] === G2.myId && ev[1] !== G2.myId) {
          const e = G2.entities.get(ev[1]);
          if (!e || e.k === "m") {
            B.kills++;
            killsOut++;
            dry = 0;
          }
        }
        break;
      case "pick":
        if (ev[2] === G2.myId) B.loot++;
        break;
      case "aoe":
        if (ev[7]) dangers.push({ s: "c", x: ev[2], y: ev[3], r: ev[4], t0: now, hit: now + (ev[5] || 0), end: now + (ev[5] || 0) + Math.min(ev[6] || 0, 4) + 0.15 });
        break;
      case "cone":
        if (ev[8]) dangers.push({ s: "k", x: ev[2], y: ev[3], dir: ev[4], arc: ev[5], r: ev[6], t0: now, hit: now + (ev[7] || 0), end: now + (ev[7] || 0) + 0.15 });
        break;
      case "line":
        if (ev[8]) dangers.push({ s: "l", x: ev[2], y: ev[3], x2: ev[4], y2: ev[5], w: ev[6], t0: now, hit: now + (ev[7] || 0), end: now + (ev[7] || 0) + 0.15 });
        break;
      case "boss":
        if (ev[1] === "eclipse") {
          const b = world.pois.braziers[ev[3] | 0];
          if (b) eclipse = { until: now + (ev[2] || 5) + 0.3, x: b.x, y: b.y };
        } else if (ev[1] === "eclipse_end" || ev[1] === "dead" || ev[1] === "reset") eclipse = null;
        break;
      default:
        break;
    }
    if (dangers.length > 40) dangers.splice(0, dangers.length - 40);
  });
  G2.on("dead", () => {
    B.deaths++;
    respawnAt = G2.now + (film ? 7 : 3 + rnd() * 2);
    goal = null;
  });
  G2.on("alive", () => {
    goal = null;
    recallUntil = 0;
  });
  G2.on("inv", () => {
    invDirty = true;
  });
  G2.on("pinv", (id) => {
    act.party("accept", id);
  });
  G2.on("treq", (id) => {
    act.trade("decline", id);
  });
  G2.on("join", () => {
    goal = null;
    camp = null;
    recallUntil = 0;
    townStep = 0;
  });
  G2.on("film", (n) => {
    if (film && n > 0 && G2.char) {
      opener = (OPENERS[G2.char.cls] || []).slice();
      openerUntil = G2.now + 9;
      goal = null;
    }
  });
  const me = () => G2.me;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const hostile = (e) => e.k === "m" && !e.dead && !(e.st & ST.DEAD);
  const mrad = (e) => MONSTERS[e.t] ? MONSTERS[e.t].r : 0.45;
  const ready = (id) => act.canCast(id) === "";
  const hpFrac = () => {
    const m = me();
    const mh = G2.char && G2.char.stats && G2.char.stats.hp || m.mhp || 1;
    return m.hp / mh;
  };
  const bagCount = () => {
    let n = 0;
    if (G2.inv && G2.inv.items) {
      for (const it of G2.inv.items) if (it) n++;
    }
    return n;
  };
  function go(x, y, now, force) {
    if (eclipse && Math.hypot(x - eclipse.x, y - eclipse.y) > 4.6) {
      if (Math.hypot(me().x - eclipse.x, me().y - eclipse.y) < 4.6) return;
      x = eclipse.x + 0.9;
      y = eclipse.y + 0.9;
    }
    const moved = !goal || Math.hypot(goal.x - x, goal.y - y) > 1;
    if (!force && !moved && act.isMoving() && now - lastMove < 0.9) return;
    if (!force && !moved && now - lastMove < 0.35) return;
    if (act.moveTo(x, y, { maxNodes: 2500 })) {
      goal = { x, y };
      lastMove = now;
    }
  }
  function halt() {
    if (act.isMoving()) act.stop();
    goal = null;
  }
  function roadIndex(y) {
    const r = world.road;
    let bi = 0, bd = 1e9;
    for (let i = 0; i < r.length; i++) {
      const d = Math.abs(r[i][1] - y);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    }
    return bi;
  }
  function sideOf(y) {
    return y > RIVER_Y2 ? 0 : y > ABBEY_Y2 ? 1 : 2;
  }
  function travel(x, y, now) {
    const m = me();
    const far = Math.abs(y - m.y) > 34 || sideOf(y) !== sideOf(m.y) || world.inTown(m.x, m.y) !== world.inTown(x, y);
    if (!far) {
      go(x, y, now);
      return;
    }
    const r = world.road;
    const i = roadIndex(m.y);
    const north = y < m.y;
    let j = Math.max(0, Math.min(r.length - 1, i + (north ? 3 : -3)));
    if (Math.hypot(r[i][0] - m.x, r[i][1] - m.y) > 9) j = i;
    go(r[j][0], r[j][1], now);
  }
  function inDanger(d, x, y, pad) {
    if (d.s === "c") return d.r <= 10 && Math.hypot(x - d.x, y - d.y) < d.r + pad;
    if (d.s === "k") {
      const dx = x - d.x, dy = y - d.y, dd = Math.hypot(dx, dy);
      if (dd > d.r + pad) return false;
      if (dd < 0.8) return true;
      let a = Math.atan2(dy, dx) - d.dir;
      while (a > Math.PI) a -= 2 * Math.PI;
      while (a < -Math.PI) a += 2 * Math.PI;
      return Math.abs(a) < d.arc / 2 + 0.25;
    }
    const vx = d.x2 - d.x, vy = d.y2 - d.y, l2 = vx * vx + vy * vy || 1;
    let t = ((x - d.x) * vx + (y - d.y) * vy) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(x - (d.x + vx * t), y - (d.y + vy * t)) < d.w / 2 + pad;
  }
  function threatAt(x, y, now, pad) {
    for (const d of dangers) if (now < d.end && inDanger(d, x, y, pad)) return d;
    return null;
  }
  function escapePoint(d, now) {
    const m = me();
    let base;
    if (d.s === "c") base = Math.atan2(m.y - d.y, m.x - d.x);
    else if (d.s === "k") {
      let a = Math.atan2(m.y - d.y, m.x - d.x) - d.dir;
      while (a > Math.PI) a -= 2 * Math.PI;
      while (a < -Math.PI) a += 2 * Math.PI;
      base = d.dir + (a >= 0 ? 1 : -1) * Math.PI / 2;
    } else {
      const a = Math.atan2(d.y2 - d.y, d.x2 - d.x);
      const side = (m.x - d.x) * -(d.y2 - d.y) + (m.y - d.y) * (d.x2 - d.x);
      base = a + (side >= 0 ? 1 : -1) * Math.PI / 2;
    }
    if (!Number.isFinite(base)) base = rnd() * 6.283;
    let best = null, bs = 1e9;
    for (let k = 0; k < 10; k++) {
      const a = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5;
      for (const len of [2.5, 4, 6, 8.5]) {
        const x = m.x + Math.cos(a) * len, y = m.y + Math.sin(a) * len;
        if (boxBlocked(world, x, y, 0.45) || threatAt(x, y, now, 0.7)) continue;
        const s = len + Math.ceil(k / 2) * 1.5;
        if (s < bs) {
          bs = s;
          best = { x, y };
        }
        break;
      }
    }
    return best;
  }
  function admin(now) {
    const c = G2.char;
    if (!c) return;
    if (c.skillPts > 0) {
      const ids = CLASSES[c.cls].skills;
      let pick = null, pr = 1e9;
      for (const id of ids) {
        const r = c.skills && c.skills[id] || 0;
        if (SKILLS[id].lvl > c.level || r >= MAX_RANK) continue;
        const score = r === 0 ? -1 : r + (SKILLS[id].basic ? -0.5 : 0);
        if (score < pr) {
          pr = score;
          pick = id;
        }
      }
      if (pick) {
        act.skillUp(pick);
        return;
      }
    }
    if (c.attrPts > 0) {
      const prim = CLASSES[c.cls].primary;
      const a = c.attrs || {};
      act.attr((a.vit || 0) * 1.6 < (a[prim] || 0) ? "vit" : prim, 1);
      return;
    }
    if (c.talents) {
      for (let t = 0; t < TALENT_LEVELS.length; t++) if (c.level >= TALENT_LEVELS[t] && c.talents[t] === -1) {
        act.talent(t, ((opts.seed || 0) + t) % 2);
        return;
      }
    }
    if (invDirty && B.autoEquip && G2.inv && G2.inv.items) {
      const eq = G2.inv.equip || {};
      for (let i = 0; i < G2.inv.items.length; i++) {
        const it = G2.inv.items[i];
        if (!it) continue;
        if (it.cls && it.cls !== c.cls) continue;
        if ((it.req || 1) > c.level) continue;
        if (itemScore(it, c.cls) > itemScore(eq[it.slot], c.cls) + 0.5) {
          act.equip(i);
          return;
        }
      }
      invDirty = false;
    }
    if (!film && now - lastSay > 60 + rnd() * 240 && world.inTown(me().x, me().y)) {
      lastSay = now;
      if (rnd() < 0.5) act.chat("say", SAY[Math.floor(rnd() * SAY.length)]);
    }
  }
  function townRun(now) {
    const m = me();
    const c = G2.char;
    const npcs = world.pois.npcs;
    const q = npcs.find((n) => n.id === "quarter"), k = npcs.find((n) => n.id === "keeper");
    if (now < townWait) return;
    if (townStep === 0) {
      if (Math.hypot(q.x - m.x, q.y - m.y) > INTERACT_R - 1.6) {
        go(q.x + 1.2, q.y + 1.5, now);
        return;
      }
      halt();
      if (invDirty) return;
      const items = G2.inv && G2.inv.items || [];
      for (let i = 0; i < items.length; i++) if (items[i]) {
        act.sell(i);
        townWait = now + 0.12;
        return;
      }
      const want = Math.min(MAX_FLASKS - (c.flasks || 0), Math.floor((c.gold || 0) / FLASK_PRICE));
      if (want > 0) act.buyFlask(want);
      townStep = 1;
      townWait = now + 0.3;
      return;
    }
    if (townStep === 1) {
      if (Math.hypot(k.x - m.x, k.y - m.y) > INTERACT_R - 1.6) {
        go(k.x + 1.5, k.y + 1.2, now);
        return;
      }
      halt();
      act.heal();
      townStep = 0;
      townWait = now + 0.4;
      B.mode = "out";
      B.trips++;
      killsOut = 0;
      camp = null;
      recallTries = 0;
    }
  }
  function goHome(now, near) {
    const m = me();
    if (world.inTown(m.x, m.y)) {
      recallUntil = 0;
      townRun(now);
      return true;
    }
    if (near && near.d < 9) return false;
    if (now < recallUntil) return true;
    if (recallTries < 4) {
      halt();
      act.recall();
      recallUntil = now + 3.7;
      recallTries++;
      return true;
    }
    travel(world.pois.spawn.x, world.pois.spawn.y, now);
    return true;
  }
  function wantZone() {
    const l = G2.char && G2.char.level || 1;
    return l < 5 ? 1 : l < 9 ? 2 : 3;
  }
  function pickCamp(now) {
    const m = me();
    const lvl = G2.char && G2.char.level || 1;
    const wz = wantZone();
    let best = -1, bs = 1e9;
    for (let i = 0; i < world.camps.length; i++) {
      const c = world.camps[i];
      const v = visited.get(i);
      if (v && now - v < 150) continue;
      if (c.lvl > lvl + 1 + (dry >> 1)) continue;
      let s = Math.hypot(c.x - m.x, c.y - m.y);
      if (c.zone !== wz && dry < 4) s += 60;
      if (c.lvl < lvl - 3) s += 40;
      if (c.elite && lvl < 3) s += 80;
      s += (i * 37 + (opts.seed || 0) * 101) % 23;
      if (s < bs) {
        bs = s;
        best = i;
      }
    }
    return best;
  }
  function explore(now) {
    const m = me();
    if (B.stayNear) {
      const h = G2.entities.get(B.stayNear) || G2.partyPos.get(B.stayNear);
      if (h) {
        const d = Math.hypot(h.x - m.x, h.y - m.y);
        if (d > 5) go(h.x + (rnd() - 0.5) * 3, h.y + (rnd() - 0.5) * 3, now);
        else if (d < 2.5) halt();
        return;
      }
    }
    if (film) {
      let best = null, bd = 1e9;
      for (const e of G2.entities.values()) if (hostile(e)) {
        const d = Math.hypot(e.x - m.x, e.y - m.y);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      if (best) {
        go(best.x, best.y, now);
        return;
      }
      let px = 0, py = 0, n = 0;
      if (G2.party) for (const mem of G2.party.members) {
        if (mem.id === G2.myId) continue;
        const e = G2.entities.get(mem.id) || G2.partyPos.get(mem.id);
        if (e) {
          px += e.x;
          py += e.y;
          n++;
        }
      }
      if (n && Math.hypot(px / n - m.x, py / n - m.y) > 4) {
        go(px / n, py / n, now);
        return;
      }
      halt();
      return;
    }
    if (camp === null || camp < 0 || visited.has(camp) && now - visited.get(camp) < 150) camp = pickCamp(now);
    if (camp < 0) {
      const r = world.road;
      const j = Math.min(r.length - 1, roadIndex(m.y) + 3);
      go(r[j][0], r[j][1], now);
      return;
    }
    const c = world.camps[camp];
    if (Math.hypot(c.x - m.x, c.y - m.y) < 5) {
      visited.set(camp, now);
      camp = null;
      dry++;
      return;
    }
    travel(c.x, c.y, now);
  }
  function scan() {
    const m = me();
    let near = null;
    const list = [];
    const anchor = B.stayNear ? G2.entities.get(B.stayNear) || null : null;
    for (const e of G2.entities.values()) {
      if (!hostile(e)) continue;
      const d = Math.hypot(e.x - m.x, e.y - m.y);
      if (d > 26) continue;
      if (anchor && Math.hypot(e.x - anchor.x, e.y - anchor.y) > (film ? 11 : 20)) continue;
      const o = { e, d };
      list.push(o);
      let s = d - (e.t === "witch" || e.t === "chanter" ? 4 : 0) - (e.el >= 2 ? 1.5 : 0) + (e.st & ST.PHASED ? 12 : 0) + (e.st & ST.INVULN ? 20 : 0);
      if (e.hp < e.mhp * 0.35) s -= 1.5;
      o.s = s;
      if (!near || s < near.s) near = o;
    }
    return { near, list };
  }
  function countNear(list, x, y, r) {
    let n = 0;
    for (const o of list) if (Math.hypot(o.e.x - x, o.e.y - y) <= r) n++;
    return n;
  }
  function fight(now, near, list) {
    const m = me();
    const c = G2.char;
    const cls = c.cls;
    const t = near.e;
    const d = near.d;
    const tr = mrad(t);
    const big = t.el >= 2 || !!(MONSTERS[t.t] && MONSTERS[t.t].heavy);
    const clN = countNear(list, t.x, t.y, 4.2);
    const meN = countNear(list, m.x, m.y, 3.4);
    const hp = hpFrac();
    const few = film ? 1 : 2;
    const cast = (id, x, y, tid) => ready(id) ? act.castSkill(id, x, y, tid || 0) : false;
    if (film && opener.length && now < openerUntil && !eclipse) {
      let cl = near, cn = -1;
      for (const o of list) {
        if (o.d > 20) continue;
        const n = countNear(list, o.e.x, o.e.y, 4.2) + (o.e.el >= 2 ? 1.5 : 0);
        if (n > cn) {
          cn = n;
          cl = o;
        }
      }
      const id = opener[0], sk = SKILLS[id], why = act.canCast(id);
      if (why !== "" && why !== "busy") opener.shift();
      else {
        const self = sk.kind === "shout" || sk.kind === "channel" || id === "hearth";
        const need = self ? id === "hearth" ? 7 : 3.2 : sk.kind === "cone" ? sk.range - 1.2 : Math.min(sk.range - 1.5, 9);
        if (cl.d > need + mrad(cl.e)) {
          go(cl.e.x, cl.e.y, now);
          return;
        }
        if (why === "") {
          if (act.isMoving()) halt();
          if (act.castSkill(id, self ? m.x : cl.e.x, self ? m.y : cl.e.y, cl.e.id)) opener.shift();
        }
        return;
      }
    }
    const away = (len) => {
      let ax = m.x - t.x, ay = m.y - t.y;
      const l = Math.hypot(ax, ay) || 1;
      ax /= l;
      ay /= l;
      for (const rot of [0, 0.7, -0.7, 1.4, -1.4]) {
        const cs = Math.cos(rot), sn = Math.sin(rot);
        const x = m.x + (ax * cs - ay * sn) * len, y = m.y + (ax * sn + ay * cs) * len;
        if (!boxBlocked(world, x, y, 0.45) && !threatAt(x, y, now, 0.6)) return { x, y };
      }
      return null;
    };
    if (cls === "warden") {
      const reach = SKILLS.cleave.range - 0.6 + tr;
      if ((meN >= 3 || hp < 0.6 || big && d < 6) && cast("rally", m.x, m.y)) return;
      if (!eclipse && d > 4.5 && d < 9 && cast("charge", t.x, t.y, t.id)) return;
      if (d < 6.5 + tr && (clN >= few || big) && cast("quake", t.x, t.y, t.id)) return;
      if (d > reach) {
        go(t.x, t.y, now);
        if (!eclipse) return;
        if (d > reach + 1.5) return;
      } else if (act.isMoving()) halt();
      if (meN >= few && cast("whirl", t.x, t.y, t.id)) return;
      if (cast("bash", t.x, t.y, t.id)) return;
      cast("cleave", t.x, t.y, t.id);
      return;
    }
    const basic = cls === "kindler" ? "bolt" : "loose";
    const range = film ? 7.5 : SKILLS[basic].range - 3;
    const los = d < 2.5 || losClear(world, m.x, m.y, t.x, t.y);
    if (!film && !eclipse && d < 3.2 + tr && (hp < 0.75 || meN >= 2)) {
      const p = away(cls === "kindler" ? 8 : 6);
      if (p && cast(cls === "kindler" ? "step" : "tumble", p.x, p.y)) return;
    }
    if (d > range || !los) {
      go(t.x, t.y, now);
      if (!eclipse || d > range + 3 || !los) return;
    }
    if (act.isMoving()) halt();
    if (cls === "kindler") {
      if (hp < 0.65 && cast("hearth", m.x, m.y)) return;
      if ((clN >= few || big) && d < 13 && cast("sunfall", t.x, t.y, t.id)) return;
      if ((big || clN >= few + 1) && cast("lance", t.x, t.y, t.id)) return;
      if (d < 6 && cast("flare", t.x, t.y, t.id)) return;
      if (film && clN >= 2 && d < 11 && cast("hearth", (m.x + t.x) / 2, (m.y + t.y) / 2)) return;
      cast("bolt", t.x, t.y, t.id);
      return;
    }
    if ((big || clN >= 3) && cast("mark", t.x, t.y, t.id)) return;
    if ((clN >= few || big) && d < 14 && cast("barrage", t.x, t.y, t.id)) return;
    if (d < 9 && (meN >= 1 || clN >= 2) && cast("snare", t.x, t.y, t.id)) return;
    if (d < 12 && (clN >= few || big) && cast("volley", t.x, t.y, t.id)) return;
    cast("loose", t.x, t.y, t.id);
  }
  function lootRun(now, near) {
    const m = me();
    const full = bagCount() >= INV_SIZE - 1;
    let best = null, bd = 1e9;
    const maxD = film && near ? near.d > 20 ? 6 : 3 : 16;
    for (const e of G2.entities.values()) {
      if (e.k !== "l") continue;
      if (e.it && full) continue;
      const bad = badLoot.get(e.id);
      if (bad && now < bad) continue;
      const d = Math.hypot(e.x - m.x, e.y - m.y);
      if (d > maxD) continue;
      if (near && near.d < 7 && d > 3) continue;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    if (!best) {
      lootId = 0;
      return false;
    }
    if (lootId !== best.id) {
      lootId = best.id;
      lootSince = now;
    }
    if (now - lootSince > 6) {
      badLoot.set(best.id, now + 30);
      lootId = 0;
      return false;
    }
    if (bd <= PICKUP_R - 0.5) {
      act.pick(best.id);
      if (now - lootSince > 1.5) badLoot.set(best.id, now + 20);
      return true;
    }
    go(best.x, best.y, now);
    return true;
  }
  function reviveRun(now, near) {
    if (!G2.party || near && near.d < 5) return false;
    const m = me();
    for (const mem of G2.party.members) {
      if (mem.id === G2.myId) continue;
      const e = G2.entities.get(mem.id);
      if (!e || !(e.dead || e.st & ST.DEAD)) continue;
      const d = Math.hypot(e.x - m.x, e.y - m.y);
      if (d > 16) continue;
      if (d > 2.2) {
        go(e.x, e.y, now);
        return true;
      }
      halt();
      if (now - wantRevive > 3.4) {
        wantRevive = now;
        act.revive(e.id);
      }
      return true;
    }
    return false;
  }
  function tick(now) {
    if (now === void 0) now = G2.now;
    const m = me();
    const c = G2.char;
    if (!G2.joined || !m || !c) return;
    if (G2.dead) {
      if (now > respawnAt) {
        respawnAt = now + 2;
        act.respawn();
      }
      return;
    }
    if (now < nextThink) return;
    nextThink = now + 0.1;
    while (dangers.length && dangers[0].end < now) dangers.shift();
    const hp = hpFrac();
    if (hp < 0.45 && c.flasks > 0) act.flask();
    if (now > nextAdmin) {
      nextAdmin = now + 0.4;
      admin(now);
    }
    if (now - stuckT > 2) {
      const movedD = Math.hypot(m.x - stuckX, m.y - stuckY);
      if (goal && movedD < 0.4 && !act.locked() && now >= recallUntil) {
        stuckN++;
        const p = nearestOpen(world, m.x + (rnd() - 0.5) * 8, m.y + (rnd() - 0.5) * 8, 0.45, 5);
        if (p) {
          act.moveTo(p[0], p[1], { force: true });
          lastMove = now + 0.6;
        }
        if (camp !== null && camp >= 0 && stuckN >= 2) {
          visited.set(camp, now);
          camp = null;
          stuckN = 0;
        }
        if (lootId) {
          badLoot.set(lootId, now + 30);
          lootId = 0;
        }
        goal = null;
        nextThink = now + 0.7;
      } else stuckN = 0;
      stuckT = now;
      stuckX = m.x;
      stuckY = m.y;
    }
    if (eclipse && now > eclipse.until) eclipse = null;
    const th = eclipse ? null : threatAt(m.x, m.y, now, 0.5);
    if (th && th.hit - now < 2.5) {
      const p = escapePoint(th, now);
      if (p) {
        const cls = c.cls;
        if (th.hit - now < 0.7 || Math.hypot(p.x - m.x, p.y - m.y) > 4) {
          if (cls === "nightjar" && ready("tumble") && act.castSkill("tumble", p.x, p.y, 0)) return;
          if (cls === "kindler" && ready("step") && act.castSkill("step", p.x, p.y, 0)) return;
        }
        if (!act.locked()) {
          go(p.x, p.y, now, !goal || Math.hypot(goal.x - p.x, goal.y - p.y) > 1.5);
          return;
        }
      }
    }
    if (eclipse && Math.hypot(eclipse.x - m.x, eclipse.y - m.y) > 3.6) {
      const p = { x: eclipse.x + 0.9, y: eclipse.y + 0.9 };
      if (Math.hypot(p.x - m.x, p.y - m.y) > 7) {
        if (c.cls === "nightjar" && ready("tumble") && act.castSkill("tumble", p.x, p.y, 0)) return;
        if (c.cls === "kindler" && ready("step") && act.castSkill("step", p.x, p.y, 0)) return;
      }
      go(p.x, p.y, now);
      return;
    }
    const { near, list } = scan();
    const inTown = world.inTown(m.x, m.y);
    if (!film) {
      if (B.mode === "out" && !inTown) {
        const bag = bagCount();
        if (bag >= 14 || killsOut >= 30 || (c.flasks || 0) === 0 && (hp < 0.5 || killsOut >= 8) || bag >= INV_SIZE - 2) {
          B.mode = "home";
          townStep = 0;
          recallTries = 0;
          recallUntil = 0;
        }
      }
      if (B.mode === "home" && goHome(now, near)) {
        B.note = "home" + townStep;
        return;
      }
    }
    if (now < recallUntil) recallUntil = 0;
    if (!film && near && hp < 0.25 && (c.flasks || 0) === 0 && c.cls !== "warden" && near.d < 6) {
      const r = world.road;
      const j = Math.max(0, roadIndex(m.y) - 4);
      go(r[j][0], r[j][1], now);
      return;
    }
    if (reviveRun(now, near)) {
      B.note = "revive";
      return;
    }
    if (film && B.stayNear && !eclipse) {
      const h = G2.entities.get(B.stayNear) || G2.partyPos.get(B.stayNear);
      if (h && Math.hypot(h.x - m.x, h.y - m.y) > 8) {
        B.note = "leash";
        go(h.x + Math.cos(leashA) * 2.6, h.y + Math.sin(leashA) * 2.6, now);
        return;
      }
    }
    if ((!near || near.d > (film ? 9 : 7)) && lootRun(now, near)) {
      B.note = "loot";
      return;
    }
    if (near && !(B.stayNear && near.d > 22)) {
      B.note = "fight";
      fight(now, near, list);
      return;
    }
    if (!near && lootRun(now, null)) {
      B.note = "loot2";
      return;
    }
    B.note = "explore" + (camp === null ? "" : camp);
    explore(now);
  }
  return B;
}

// bots.mjs
var argv = process.argv.slice(2);
var arg = (k, d) => {
  const i = argv.indexOf(k);
  return i >= 0 && argv[i + 1] !== void 0 ? argv[i + 1] : d;
};
var port = +arg("--port", 8080);
var count = Math.max(0, +arg("--count", 4) | 0);
var seconds = Math.max(1, +arg("--seconds", 60));
var host = arg("--host", "127.0.0.1");
var verbose = argv.includes("--verbose");
var log = (...a) => {
  if (verbose) console.error(...a);
};
var url = `ws://${host}:${port}/ws`;
var Sock = class extends wrapper_default {
  constructor(u) {
    super(u, { perMessageDeflate: false, handshakeTimeout: 8e3 });
  }
};
var errors = 0;
var bots = [];
var run = Math.random().toString(36).slice(2, 6);
var t0 = performance.now() / 1e3;
function memStorage2() {
  const m = /* @__PURE__ */ new Map();
  return { getItem: (k) => m.has(k) ? m.get(k) : null, setItem: (k, v) => {
    m.set(k, String(v));
  } };
}
function spawn(i) {
  const G2 = createState();
  const name = `Bot-${run}${i.toString(36).padStart(2, "0")}`;
  const cls = CLASS_IDS[i % CLASS_IDS.length];
  const bot = { i, name, cls, G: G2, joined: false, excs: 0, rejects: 0 };
  bot.net = createNet(G2, { url, WebSocketImpl: Sock, storage: memStorage2(), onError: (e) => {
    if (bot.excs++ < 3) {
      errors++;
      log(name, "handler error", e && e.stack || e);
    }
  } });
  bot.brain = createBrain(G2, { style: "bot", seed: i + 1 });
  G2.on("join", () => {
    if (!bot.joined) {
      bot.joined = true;
      log(name, "joined as", cls, "id", G2.myId);
    }
  });
  G2.on("reject", (why) => {
    bot.rejects++;
    errors++;
    log(name, "rejected:", why);
  });
  if (verbose) G2.on("sys", (t, k) => {
    if (k === "warn") log(name, "sys:", t);
  });
  G2.act.join(name, cls);
  bots.push(bot);
}
for (let i = 0; i < count; i++) setTimeout(() => spawn(i), Math.min(2500, count * 60) * (i / Math.max(1, count)));
var late = 0;
var ticks = 0;
var timer = setInterval(() => {
  const now = performance.now() / 1e3;
  const s = performance.now();
  for (const b of bots) {
    try {
      b.net.frame(now);
      b.brain.tick(now);
    } catch (e) {
      if (b.excs++ < 3) {
        errors++;
        log(b.name, "tick error", e && e.stack || e);
      }
    }
  }
  ticks++;
  if (performance.now() - s > 50) late++;
  if (verbose && ticks % 200 === 0) {
    const k = bots.reduce((a, b) => a + b.brain.kills, 0), l = bots.reduce((a, b) => a + b.brain.loot, 0), d = bots.reduce((a, b) => a + b.brain.deaths, 0);
    const lv = bots.map((b) => b.G.char ? b.G.char.level : 0).join(",");
    log(`[${(now - t0).toFixed(0)}s] joined ${bots.filter((b) => b.joined).length}/${count} kills ${k} loot ${l} deaths ${d} lateTicks ${late} levels ${lv}`);
  }
}, 50);
function finish() {
  clearInterval(timer);
  const out = { joined: 0, kills: 0, loot: 0, deaths: 0, errors: 0 };
  for (const b of bots) {
    if (b.joined) out.joined++;
    out.kills += b.brain.kills;
    out.loot += b.brain.loot;
    out.deaths += b.brain.deaths;
    const st = b.net.stats;
    errors += st.connectFails + st.drops + st.badMsgs;
    if (!b.joined && !st.connectFails && !b.rejects) errors++;
  }
  out.errors = errors + Math.max(0, count - bots.length);
  if (verbose) for (const b of bots) log(b.name, b.cls, "lvl", b.G.char ? b.G.char.level : "-", "kills", b.brain.kills, "loot", b.brain.loot, "deaths", b.brain.deaths, "trips", b.brain.trips, "mode", b.brain.mode, b.brain.note, b.G.me ? `@${b.G.me.x.toFixed(0)},${b.G.me.y.toFixed(0)} hp ${b.G.me.hp}` : "", `fl ${b.G.char ? b.G.char.flasks : "-"} gold ${b.G.char ? b.G.char.gold : "-"}`, `snaps ${b.net.stats.snaps} hard ${b.net.stats.hardSnaps}`);
  for (const b of bots) {
    try {
      b.net.close();
    } catch (e) {
    }
  }
  process.stdout.write(JSON.stringify(out) + "\n");
  setTimeout(() => process.exit(0), 150);
}
setTimeout(finish, seconds * 1e3);
process.on("uncaughtException", (e) => {
  errors++;
  log("uncaught", e && e.stack || e);
});
process.on("unhandledRejection", (e) => {
  errors++;
  log("unhandled", e && e.stack || e);
});
