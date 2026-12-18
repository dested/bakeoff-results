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
      decompress(data, fin2, callback) {
        zlibLimiter.add((done) => {
          this._decompress(data, fin2, (err, result) => {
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
      compress(data, fin2, callback) {
        zlibLimiter.add((done) => {
          this._compress(data, fin2, (err, result) => {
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
      _decompress(data, fin2, callback) {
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
        if (fin2) this._inflate.write(TRAILER);
        this._inflate.flush(() => {
          const err = this._inflate[kError];
          if (err) {
            this._inflate.close();
            this._inflate = null;
            callback(err);
            return;
          }
          const concat = fin2 ? bufferUtil.concat : bufferUtil.concatSlow;
          const data2 = concat(this._inflate[kBuffers], this._inflate[kTotalLength]);
          if (this._inflate._readableState.endEmitted) {
            this._inflate.close();
            this._inflate = null;
          } else {
            this._inflate[kTotalLength] = 0;
            this._inflate[kBuffers] = [];
            if (fin2 && this.params[`${endpoint}_no_context_takeover`]) {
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
      _compress(data, fin2, callback) {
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
          if (fin2) {
            data2 = new FastBuffer(data2.buffer, data2.byteOffset, data2.length - 4);
          }
          this._deflate[kCallback] = null;
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          if (fin2 && this.params[`${endpoint}_no_context_takeover`]) {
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
    var http2 = require("http");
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
      const request = isSecure ? https.request : http2.request;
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
          ws._socket.once("finish", function finish() {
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
    var http2 = require("http");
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
          this._server = http2.createServer((req, res) => {
            const body = http2.STATUS_CODES[426];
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
          const server2 = this._server;
          this._removeListeners();
          this._removeListeners = this._server = null;
          server2.close(() => {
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
    function addListeners(server2, map) {
      for (const event of Object.keys(map)) server2.on(event, map[event]);
      return function removeListeners() {
        for (const event of Object.keys(map)) {
          server2.removeListener(event, map[event]);
        }
      };
    }
    function emitClose(server2) {
      server2._state = CLOSED;
      server2.emit("close");
    }
    function socketOnError() {
      this.destroy();
    }
    function abortHandshake(socket, code, message, headers) {
      message = message || http2.STATUS_CODES[code];
      headers = {
        Connection: "close",
        "Content-Type": "text/html",
        "Content-Length": Buffer.byteLength(message),
        ...headers
      };
      socket.once("finish", socket.destroy);
      socket.end(
        `HTTP/1.1 ${code} ${http2.STATUS_CODES[code]}\r
` + Object.keys(headers).map((h) => `${h}: ${headers[h]}`).join("\r\n") + "\r\n\r\n" + message
      );
    }
    function abortHandshakeOrEmitwsClientError(server2, req, socket, code, message, headers) {
      if (server2.listenerCount("wsClientError")) {
        const err = new Error(message);
        Error.captureStackTrace(err, abortHandshakeOrEmitwsClientError);
        server2.emit("wsClientError", err, socket, req);
      } else {
        abortHandshake(socket, code, message, headers);
      }
    }
  }
});

// server/main.js
var import_http = __toESM(require("http"), 1);
var import_fs = __toESM(require("fs"), 1);
var import_path = __toESM(require("path"), 1);
var import_crypto = __toESM(require("crypto"), 1);
var import_url = require("url");

// node_modules/ws/wrapper.mjs
var import_stream = __toESM(require_stream(), 1);
var import_extension = __toESM(require_extension(), 1);
var import_permessage_deflate = __toESM(require_permessage_deflate(), 1);
var import_receiver = __toESM(require_receiver(), 1);
var import_sender = __toESM(require_sender(), 1);
var import_subprotocol = __toESM(require_subprotocol(), 1);
var import_websocket = __toESM(require_websocket(), 1);
var import_websocket_server = __toESM(require_websocket_server(), 1);

// shared/defs.js
var TICK_HZ = 20;
var DT = 1 / TICK_HZ;
var PLAYER_R = 0.4;
var BASE_MOVE = 6.2;
var VIEW_R = 34;
var PICKUP_R = 2.6;
var INTERACT_R = 4.5;
var INV_SIZE = 40;
var MAX_LEVEL = 30;
var MAX_RANK = 10;
var MAX_FLASKS = 8;
var PARTY_MAX = 5;
var PARTY_XP_R = 36;
var basicLock = (aps) => 0.8 / aps;
var basicCast = (aps) => 0.34 / aps;
var skillLock = (sk, aps) => sk.basic ? basicLock(aps) : sk.lock;
var skillCast = (sk, aps) => sk.basic ? basicCast(aps) : sk.cast;
var FLASK_CD = 8;
var FLASK_HEAL = 0.45;
var FLASK_DUR = 2.5;
var RECALL_TIME = 3;
var REVIVE_TIME = 3;
var xpToNext = (lvl) => Math.round(50 * Math.pow(lvl, 1.6));
var monsterHpScale = (lvl) => Math.pow(1.17, lvl - 1);
var monsterDmgScale = (lvl) => Math.pow(1.12, lvl - 1);
var itemScale = (ilvl) => Math.pow(1.11, ilvl - 1);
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
var ATTRS = ["str", "dex", "vit", "wil"];
var ATTR_PER_LEVEL = 3;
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
var ELITE_NAMES_A = ["Grave", "Ash", "Rot", "Gloam", "Cinder", "Bone", "Mire", "Hollow", "Wither", "Soot", "Dusk", "Char", "Thorn", "Pale", "Blight"];
var ELITE_NAMES_B = ["maw", "fang", "hide", "claw", "gut", "eye", "tongue", "rib", "skull", "heart", "spine", "shank", "brow", "grin"];
var ELITE_TITLES = ["the Unlit", "the Starved", "Who Waits", "the Patient", "of the Long Night", "the Lampbreaker", "the Quiet", "Sun-Forsaken", "the Gnawer", "the Last"];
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
var GAMBLE_SLOTS = ["weapon", "offhand", "helm", "chest", "gloves", "boots", "ring", "amulet"];
var gamblePrice = (lvl, slot) => Math.round((slot === "ring" || slot === "amulet" ? 90 : slot === "weapon" ? 70 : 50) * (1 + lvl * 0.45));
var QUESTS = [
  { id: "q1", title: "Beyond the Cinder Gate", text: "Go out through the north gate and put down 8 Husks in the Ashen Fields.", type: "kill", target: "husk", n: 8, xp: 80, gold: 60, item: 1 },
  { id: "q2", title: "Break the Pack", text: "Packs follow leaders with names. Kill a pack leader.", type: "elite", n: 1, xp: 200, gold: 120, item: 2 },
  { id: "q3", title: "The Weeping Bridge", text: "Follow the road north and wake the waystone at the Weeping Bridge.", type: "reach", target: "bridge", xp: 300, gold: 150, item: 1 },
  { id: "q4", title: "Witch-Hunt", text: "The Mire Witches raise what you kill. Burn 4 of them in the Drownwood.", type: "kill", target: "witch", n: 4, xp: 700, gold: 250, item: 2 },
  { id: "q5", title: "The Abbey Doors", text: "Cross the Drownwood and wake the waystone at the Abbey doors.", type: "reach", target: "abbey", xp: 900, gold: 300, item: 2 },
  { id: "q6", title: "Silence the Bells", text: "Bell Chanters ward everything near them. Silence 4 in the Sunless Abbey.", type: "kill", target: "chanter", n: 4, xp: 1500, gold: 400, item: 2 },
  { id: "q7", title: "Eat the Sun-Eater", text: "Oruun waits at the Eclipse Altar. Bring friends. When the light dies, run to the brazier that still burns.", type: "boss", xp: 4e3, gold: 1500, item: 3 }
];
var NPCS = {
  quarter: {
    name: "Marrow",
    title: "Quartermaster",
    role: "vendor",
    lines: ["Flasks, and coin for whatever you drag back. Nothing is wasted in Lasthearth.", "If it glows, keep it. If it does not, I will melt it."]
  },
  gambler: {
    name: "Old Sable",
    title: "Ragpicker",
    role: "gamble",
    lines: ["I find things out there. I do not look at them too closely. Neither should you, until you have paid.", "Could be rags. Could be sunforged. That is the fun of it."]
  },
  keeper: {
    name: "Ione",
    title: "Hearthkeeper",
    role: "healer",
    lines: ["Sit. Warm yourself. The Hearth has burned since the sun went out, and it will burn while one of us still feeds it.", "Oruun ate the sun. Somewhere inside him it is still burning.", "Forget what you have learned? The fire can do that, for a price."]
  },
  smith: {
    name: "Brannoch",
    title: "Bellfounder",
    role: "smith",
    lines: ["Bring me a thing worth the coal and I will make it sing a different note.", "Reforging keeps the metal and changes the song."]
  }
};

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
var dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
var dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}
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
  const spawn = { x: 112.5, y: 403.5 };
  {
    const q = [idx(Math.floor(spawn.x), Math.floor(spawn.y))];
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
  const pick2 = (table) => {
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
      let type = near ? cr() < 0.75 ? "husk" : "hound" : pick2(zone.table);
      if (elite && (type === "bloat" || type === "rootling" || type === "eye")) type = z === 1 ? "husk" : z === 2 ? "brute" : "knight";
      const second = !near && cr() < 0.45 ? pick2(zone.table) : null;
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
    pois: { spawn, hearth: { x: 112.5, y: 410.5 }, gate: { x: 112.5, y: TOWN.y0 + 1 }, outside: { x: 112.5, y: TOWN.y0 - 8 }, waypoints, npcs, arena: ARENA, braziers, bossSpawn: { x: ARENA.x, y: ARENA.y - 4 }, bridge: { x: bridgeX + 0.5, y: RIVER_Y + 0.5 }, abbeyGate: { x: gateX + 0.5, y: ABBEY_Y + 0.5 } },
    zoneAt,
    roadX,
    reach,
    tileAt: (x, y) => get(Math.floor(x), Math.floor(y)),
    inTown: (x, y) => x >= TOWN.x0 && x <= TOWN.x1 + 1 && y >= TOWN.y0 && y <= TOWN.y1 + 1
  };
  return world;
}

// server/monsters.js
var r2 = (v) => Math.round(v * 100) / 100;
var pick = (a) => a[Math.floor(Math.random() * a.length)];
function monsterAdd(m) {
  const o = { id: m.id, k: "m", t: m.type, l: m.lvl, x: r2(m.x), y: r2(m.y), f: r2(m.f), hp: Math.ceil(m.hp), mhp: m.mhp, st: m.st, el: m.el };
  if (m.name) o.n = m.name;
  if (m.af) o.af = m.af;
  return o;
}
function spawnMonster(R, type, lvl, x, y, el = 0, camp = null, extra = null) {
  const def = MONSTERS[type];
  const o = nearestOpen(R.world, x, y, Math.min(def.r, 0.45), 6) || [x, y];
  const hpMul = el === 2 ? 3.4 : el === 1 ? 1.35 : 1;
  const m = {
    id: R.id(),
    k: "m",
    type,
    def,
    lvl,
    x: o[0],
    y: o[1],
    f: Math.random() * 6.28,
    r: def.r * (el === 2 ? 1.25 : 1),
    el,
    ver: 1,
    st: 0,
    hp: 0,
    mhp: Math.round(def.hp * monsterHpScale(lvl) * hpMul),
    dmgMul: monsterDmgScale(lvl) * (el === 2 ? 1.55 : el === 1 ? 1.15 : 1),
    spd: def.spd,
    atkCd: def.atkCd || 2,
    aggro: def.ai === "turret" ? 14 : el ? 13 : 10.5,
    hx: o[0],
    hy: o[1],
    camp,
    dead: false,
    deadAt: 0,
    removeAt: 0,
    target: null,
    atk: null,
    dash: null,
    busyUntil: 0,
    nextAtk: 0,
    nextSpecial: R.time + 2 + Math.random() * 3,
    nextAura: 0,
    stunUntil: 0,
    slowUntil: 0,
    rootUntil: 0,
    tauntUntil: 0,
    wardUntil: 0,
    markUntil: 0,
    markAmp: 0,
    invulnUntil: 0,
    phased: false,
    phaseAt: 0,
    burn: null,
    bleed: null,
    dmgBy: /* @__PURE__ */ new Set(),
    lastHit: -99,
    awake: false,
    sig: "",
    slotA: Math.random() * 6.28,
    mode: 0,
    modeUntil: 0,
    raised: false,
    affix: null
  };
  if (el === 2) {
    const a = pick(AFFIX_IDS);
    m.af = [a];
    m.affix = { [a]: 1 };
    m.name = pick(ELITE_NAMES_A) + pick(ELITE_NAMES_B) + " " + pick(ELITE_TITLES);
    if (a === "swift") {
      m.spd *= 1.4;
      m.atkCd *= 0.65;
    }
  }
  if (def.boss) {
    m.el = 3;
    m.name = def.name;
    m.phase = 0;
    m.aggro = 15;
  }
  if (extra) Object.assign(m, extra);
  m.hp = m.mhp;
  R.monsters.set(m.id, m);
  R.gridAdd(m);
  if (camp) camp.mobs.push(m);
  return m;
}
function spawnCamp(R, cs) {
  const c = cs.c;
  cs.mobs = [];
  c.mobs.forEach(([type, el], i) => {
    const a = i / c.mobs.length * 6.28 + Math.random(), rr = i === 0 ? 0 : 1.5 + Math.random() * 2.5;
    spawnMonster(R, type, c.lvl, c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr, c.elite ? el : 0, cs);
  });
}
function initMonsters(R, opts) {
  R.awake = [];
  R.camps = [];
  if (opts.film) return;
  R.camps = R.world.camps.map((c) => ({ c, mobs: [], respawnAt: 0 }));
  for (const cs of R.camps) spawnCamp(R, cs);
  spawnBoss(R);
}
function spawnBoss(R) {
  const b = R.world.pois.bossSpawn;
  R.boss = spawnMonster(R, "suneater", 13, b.x, b.y, 3);
  R.boss.f = Math.PI / 2;
  return R.boss;
}
function wakeCamp(R, m, p) {
  if (!m.camp) return;
  for (const o of m.camp.mobs) if (!o.dead && !o.target) o.target = p;
}
function updateAwake(R) {
  const t = R.time, awake = [];
  for (const m of R.monsters.values()) {
    if (m.dead) {
      if (t >= m.removeAt) {
        R.gridRemove(m);
        R.monsters.delete(m.id);
      }
      continue;
    }
    let near = false;
    for (const p of R.players.values()) {
      const dx = p.x - m.x, dy = p.y - m.y;
      if (dx * dx + dy * dy < 2100) {
        near = true;
        break;
      }
    }
    if (near) awake.push(m);
    else if (m.awake) {
      m.target = null;
      m.atk = null;
      m.dash = null;
      if (!m.def.boss) m.hp = m.mhp;
      if (m.raised) {
        m.dead = true;
        m.removeAt = 0;
      }
    }
    m.awake = near;
  }
  R.awake = awake;
  if (R.tickN % 40 === 0) {
    for (const cs of R.camps) {
      if (cs.respawnAt === 0) {
        if (cs.mobs.every((m) => m.dead)) cs.respawnAt = t + 40;
      } else if (t >= cs.respawnAt && (t >= cs.respawnAt + 50 || !R.nearestPlayer(cs.c.x, cs.c.y, 20))) {
        cs.respawnAt = 0;
        spawnCamp(R, cs);
        for (const m of cs.mobs) R.emit(m.x, m.y, ["aoe", "nova", Math.round(m.x * 100) / 100, Math.round(m.y * 100) / 100, 1.2, 0, 0.5, 0]);
      }
    }
    if (!R.film && R.boss && R.boss.dead && t >= R.boss.deadAt + 150 && !R.nearestPlayer(R.world.pois.arena.x, R.world.pois.arena.y, 20)) spawnBoss(R);
  }
}
function tickMonsters(R) {
  if (R.tickN % 10 === 0) updateAwake(R);
  const t = R.time, list = R.awake;
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (!m.dead) {
      try {
        tickMonster(R, m, t);
      } catch (e) {
        console.error("monster", m.type, e);
        m.atk = null;
      }
    }
  }
}
var dmgOf = (m, mult = 1) => (m.def.dmg[0] + Math.random() * (m.def.dmg[1] - m.def.dmg[0])) * m.dmgMul * mult;
function walk(R, m, tx, ty, speed, t) {
  if (m.rootUntil > t) return;
  if (m.slowUntil > t) speed *= 0.55;
  const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
  if (d < 0.05) return;
  const step = Math.min(d, speed * DT);
  const moved = moveCircle(R.world, m, dx / d * step, dy / d * step, Math.min(m.r, 0.45));
  if (moved < step * 0.3) {
    const a = Math.atan2(dy, dx) + (m.id % 2 ? 1.3 : -1.3);
    moveCircle(R.world, m, Math.cos(a) * step, Math.sin(a) * step, Math.min(m.r, 0.45));
  }
  m.f = Math.atan2(dy, dx);
  R.gridMove(m);
}
var pathBudget = 0;
var pathTick = -1;
function approach(R, m, tg, t, ring) {
  if (m.rootUntil > t) return;
  if (m.path && t < m.pathUntil) {
    const ox2 = m.x, oy2 = m.y;
    const going = followPath(R.world, m, m.spd * (m.slowUntil > t ? 0.55 : 1), DT, Math.min(m.r, 0.42));
    if (m.x !== ox2 || m.y !== oy2) m.f = Math.atan2(m.y - oy2, m.x - ox2);
    R.gridMove(m);
    if (!going) m.path = null;
    return;
  }
  m.path = null;
  const rr = ring ?? Math.min(1.1, m.def.range * 0.6);
  const ox = m.x, oy = m.y;
  walk(R, m, tg.x + Math.cos(m.slotA) * rr, tg.y + Math.sin(m.slotA) * rr, m.spd, t);
  if (Math.hypot(m.x - ox, m.y - oy) < m.spd * DT * 0.35) m.stuck = (m.stuck || 0) + DT;
  else m.stuck = Math.max(0, (m.stuck || 0) - DT * 0.5);
  if (m.stuck > 0.5) {
    if (pathTick !== R.tickN) {
      pathTick = R.tickN;
      pathBudget = 3;
    }
    if (pathBudget > 0) {
      pathBudget--;
      m.stuck = 0;
      const p = findPath(R.world, m.x, m.y, tg.x, tg.y, 900, Math.min(m.r, 0.42));
      if (p && p.length > 1) {
        m.path = p;
        m.pi = 0;
        m.pathUntil = t + 3.5;
      } else m.slotA = Math.random() * 6.28;
    }
  }
}
function startAtk(R, m, t, key, windup, tx, ty, o) {
  const dir = Math.atan2(ty - m.y, tx - m.x);
  m.f = dir;
  m.atk = Object.assign({ key, at: t + windup, tx, ty, dir }, o || {});
  m.nextAtk = t + windup + m.atkCd;
  R.emit(m.x, m.y, ["matk", m.id, key, r2(dir), r2(tx), r2(ty), r2(windup)]);
}
function shoot(R, m, a, kind, speed, opts = {}) {
  const dir = a.tg && !a.tg.dead ? Math.atan2(a.tg.y - m.y, a.tg.x - m.x) : a.dir;
  R.spawnProj({
    kind,
    x: m.x + Math.cos(dir) * 0.6,
    y: m.y + Math.sin(dir) * 0.6,
    dir,
    speed,
    range: m.def.range + 4,
    ttl: opts.ttl,
    r: opts.r || 0.4,
    team: "m",
    owner: m,
    homing: opts.homing,
    turn: opts.turn,
    onHit(p) {
      R.hitPlayer(m, p, dmgOf(m), { direct: true, slow: opts.slow, flags: opts.flags || 0 });
    }
  });
}
function circleHit(R, m, x, y, r, mult, opts = {}) {
  R.forPlayers(x, y, r + 0.3, (p) => R.hitPlayer(m, p, dmgOf(m, mult), opts));
}
var RESOLVE = {
  melee(R, m, a) {
    const p = a.tg;
    if (p && !p.dead && dist(m.x, m.y, p.x, p.y) <= m.def.range + m.r + 0.7) R.hitPlayer(m, p, dmgOf(m), { direct: true });
  },
  swoop(R, m, a) {
    RESOLVE.melee(R, m, a);
    m.mode = 1;
    m.modeUntil = R.time + 1.3;
  },
  leap(R, m, a) {
    const d = Math.min(m.def.leapRange + 1, dist(m.x, m.y, a.tx, a.ty));
    m.dash = { dx: Math.cos(a.dir), dy: Math.sin(a.dir), left: d, speed: 17, land: true };
    m.busyUntil = R.time + d / 17 + 0.3;
  },
  fuse(R, m) {
    explode(R, m, m.def.blast, 1);
    R.killMonster(m, null);
  },
  shoot(R, m, a) {
    shoot(R, m, a, m.def.proj, m.def.projSpd, m.type === "witch" || m.type === "chanter" ? { slow: 2, flags: HF.GLOAM } : m.type === "eye" ? { homing: a.tg, turn: 1.5, ttl: 5, r: 0.55, flags: HF.GLOAM } : {});
  },
  slam(R, m, a) {
    circleHit(R, m, a.tx, a.ty, m.def.slam, 1, { knock: 2.5, kx: a.tx, ky: a.ty });
  },
  raise(R, m) {
    let c = null;
    R.forMonsters(m.x, m.y, 10, (o) => {
      if (!c && !o.raised && !o.rez && o.el < 2 && !o.def.boss && o.type !== "bloat") c = o;
    }, true);
    if (c) {
      c.rez = true;
      c.removeAt = 0;
      const n = spawnMonster(R, c.type, c.lvl, c.x, c.y, 0, null, { raised: true });
      n.hp = n.mhp = Math.round(n.mhp * 0.6);
      n.target = m.target;
      n.awake = true;
      R.awake.push(n);
      R.emit(c.x, c.y, ["aoe", "nova", r2(c.x), r2(c.y), 1.6, 0, 0.5, 0]);
    } else {
      let w = null;
      R.forMonsters(m.x, m.y, 10, (o) => {
        if (o.hp < o.mhp && (!w || o.hp / o.mhp < w.hp / w.mhp)) w = o;
      });
      if (w) {
        const h = Math.round(w.mhp * 0.25);
        w.hp = Math.min(w.mhp, w.hp + h);
        w.ver++;
        R.emit(w.x, w.y, ["hit", w.id, h, HF.HEAL, m.id]);
      }
    }
  },
  nova(R, m, a) {
    circleHit(R, m, m.x, m.y, a.r, 0.9, { slow: 3, flags: HF.FROST });
  },
  roar() {
  },
  // boss
  cleave(R, m, a) {
    R.forPlayers(m.x, m.y, 7.3, (p, d) => {
      if (d < 1.8 || Math.abs(angDiff(Math.atan2(p.y - m.y, p.x - m.x), a.dir)) < 1) R.hitPlayer(m, p, dmgOf(m, 1.5), { direct: true, knock: 2 });
    });
  },
  lance(R, m, a) {
    const ux = Math.cos(a.dir), uy = Math.sin(a.dir);
    R.forPlayers(m.x, m.y, 26, (p) => {
      const rx = p.x - m.x, ry = p.y - m.y, al = rx * ux + ry * uy, pe = Math.abs(rx * uy - ry * ux);
      if (al > 0 && al < 24 && pe < 1.6) R.hitPlayer(m, p, dmgOf(m, 1.8), { flags: HF.GLOAM });
    });
  },
  meteor() {
  },
  summon() {
  },
  eclipse() {
  }
};
function explode(R, m, r, mult) {
  R.emit(m.x, m.y, ["aoe", "blast", r2(m.x), r2(m.y), r2(r), 0, 0.4, 1]);
  circleHit(R, m, m.x, m.y, r, mult, { flags: HF.FIRE });
  R.forMonsters(m.x, m.y, r, (o) => {
    if (o !== m && !o.def.boss) R.hitMonster(null, o, o.mhp * 0.3 + 5, HF.FIRE, { dot: true });
  });
}
function onMonsterDeath(R, m, killer) {
  const t = R.time;
  if (m.type === "bloat" && killer) {
    R.emit(m.x, m.y, ["aoe", "blast", r2(m.x), r2(m.y), r2(m.def.blast * 0.85), 0.5, 0.3, 1]);
    R.after(0.5, () => explode(R, m, m.def.blast * 0.85, 0.7));
  }
  if (m.affix && m.affix.molten) {
    R.emit(m.x, m.y, ["aoe", "blast", r2(m.x), r2(m.y), 4, 1.2, 0.4, 1]);
    R.after(1.2, () => {
      R.emit(m.x, m.y, ["aoe", "blast", r2(m.x), r2(m.y), 4, 0, 0.4, 1]);
      circleHit(R, m, m.x, m.y, 4, 2.2, { flags: HF.FIRE });
    });
  }
  if (killer && m.burn && m.burn.until > t && m.burn.src && m.burn.src.tal && m.burn.src.tal.wildfire) {
    const b = m.burn;
    R.forMonsters(m.x, m.y, 4, (o) => R.applyDot(o, b.src, "burn", b.dps, 3));
  }
  if (killer && killer.stats && killer.stats.u.gravecleaver) {
    R.emit(m.x, m.y, ["aoe", "killburst", r2(m.x), r2(m.y), 3.2, 0, 0.4, 0]);
    const dmg = m.mhp * 0.25;
    R.forMonsters(m.x, m.y, 3.2, (o) => {
      if (o !== m) R.hitMonster(killer, o, dmg, 0, { dot: true });
    });
  }
  if (m.def.boss) bossDied(R, m, killer);
}
function tickMonster(R, m, t) {
  for (const kind of ["burn", "bleed"]) {
    const d = m[kind];
    if (!d) continue;
    if (t >= d.next) {
      d.next += 0.5;
      R.hitMonster(d.src && !d.src.gone ? d.src : null, m, d.dps * 0.5, HF.DOT | (kind === "burn" ? HF.FIRE : 0), { dot: true });
      if (m.dead) return;
    }
    if (t >= d.until) m[kind] = null;
  }
  const stunned = m.stunUntil > t;
  if (!stunned) {
    if (m.def.boss) tickBoss(R, m, t);
    else {
      let tg = m.target;
      if (tg && (tg.dead || tg.gone || tg.safe || dist(tg.x, tg.y, m.x, m.y) > 36 || dist(m.x, m.y, m.hx, m.hy) > 55)) {
        tg = m.target = null;
        m.tauntUntil = 0;
      }
      if (!tg && (R.tickN + m.id) % 5 === 0) {
        const p = R.nearestPlayer(m.x, m.y, m.aggro);
        if (p && losClear(R.world, m.x, m.y, p.x, p.y)) {
          tg = m.target = p;
          wakeCamp(R, m, p);
        }
      }
      if (m.dash) {
        const going = dashStep(R.world, m, DT, Math.min(m.r, 0.45));
        R.gridMove(m);
        if (!going) circleHit(R, m, m.x, m.y, 1.5, 1.3, { direct: true });
      } else if (m.atk) {
        if (t >= m.atk.at) {
          const a = m.atk;
          m.atk = null;
          m.busyUntil = t + 0.35;
          RESOLVE[a.key](R, m, a);
          if (m.dead) return;
        }
      } else if (t >= m.busyUntil) {
        if (tg) AI[m.def.ai](R, m, t, tg, dist(m.x, m.y, tg.x, tg.y));
        else if (dist(m.x, m.y, m.hx, m.hy) > 2.5) {
          walk(R, m, m.hx, m.hy, m.spd, t);
          if (m.hp < m.mhp) m.hp = Math.min(m.mhp, m.hp + m.mhp * 0.03);
        }
      }
      if (m.affix && tg) tickAffix(R, m, t);
    }
  }
  let st = 0;
  if (stunned) st |= ST.STUN;
  if (m.slowUntil > t) st |= ST.SLOW;
  if (m.rootUntil > t) st |= ST.ROOT;
  if (m.burn) st |= ST.BURN;
  if (m.phased) st |= ST.PHASED;
  if (m.markUntil > t) st |= ST.MARKED;
  if (m.wardUntil > t) st |= ST.WARDED;
  if (m.tauntUntil > t) st |= ST.TAUNT;
  if (m.invulnUntil > t) st |= ST.INVULN;
  if (m.enraged) st |= ST.ENRAGE;
  m.st = st;
  const sig = r2(m.x) + "," + r2(m.y) + "," + st + "," + r2(m.f);
  if (sig !== m.sig) {
    m.sig = sig;
    m.ver++;
  }
}
function tickAffix(R, m, t) {
  if (t < m.nextAura) return;
  m.nextAura = t + 1;
  if (m.affix.warding && m.camp) {
    for (const o of m.camp.mobs) if (o !== m && !o.dead) o.wardUntil = t + 1.6;
  }
  if (m.affix.molten && R.tickN % 40 < 20) {
    R.addZone({ kind: "molten", x: m.x, y: m.y, r: 1.8, dur: 4, tick: 0.5, hostile: true, onTick(z) {
      circleHit(R, m, z.x, z.y, z.r, 0.35, { flags: HF.FIRE | HF.DOT });
    } });
  }
  if (m.affix.chilling && t >= m.nextSpecial && !m.atk) {
    m.nextSpecial = t + 6;
    R.emit(m.x, m.y, ["aoe", "nova", r2(m.x), r2(m.y), 5.5, 0.9, 0.3, 1]);
    startAtk(R, m, t, "nova", 0.9, m.x + Math.cos(m.f), m.y + Math.sin(m.f), { r: 5.5 });
  }
}
function meleeAI(R, m, t, tg, d) {
  if (d <= m.def.range + m.r * 0.5) {
    m.f = Math.atan2(tg.y - m.y, tg.x - m.x);
    if (t >= m.nextAtk) startAtk(R, m, t, "melee", m.def.windup, tg.x, tg.y, { tg });
  } else approach(R, m, tg, t);
}
function rangedAI(R, m, t, tg, d, special) {
  const keep = m.def.keep;
  if (special && special()) return;
  if (d < keep - 2.5 && t >= m.modeUntil) {
    walk(R, m, m.x + (m.x - tg.x), m.y + (m.y - tg.y), m.spd, t);
    if (Math.random() < 0.02) m.modeUntil = t + 2.5;
  } else if (d > m.def.range || !losClear(R.world, m.x, m.y, tg.x, tg.y)) approach(R, m, tg, t, keep * 0.6);
  else {
    m.f = Math.atan2(tg.y - m.y, tg.x - m.x);
    if (t >= m.nextAtk) startAtk(R, m, t, "shoot", m.def.windup, tg.x, tg.y, { tg });
  }
}
var AI = {
  melee: meleeAI,
  swarm: meleeAI,
  knight: meleeAI,
  leaper(R, m, t, tg, d) {
    if (d > 3.5 && d < m.def.leapRange && t >= m.nextSpecial && losClear(R.world, m.x, m.y, tg.x, tg.y, 1)) {
      m.nextSpecial = t + m.def.leapCd + Math.random() * 2;
      R.emit(tg.x, tg.y, ["aoe", "slam", r2(tg.x), r2(tg.y), 1.5, 0.45 + d / 17, 0.2, 1]);
      startAtk(R, m, t, "leap", 0.45, tg.x, tg.y);
    } else meleeAI(R, m, t, tg, d);
  },
  swooper(R, m, t, tg, d) {
    if (m.mode === 1) {
      if (t >= m.modeUntil) m.mode = 0;
      else {
        const a = Math.atan2(m.y - tg.y, m.x - tg.x) + 0.9;
        walk(R, m, m.x + Math.cos(a) * 3, m.y + Math.sin(a) * 3, m.spd, t);
        return;
      }
    }
    if (d <= m.def.range + 0.4) {
      if (t >= m.nextAtk) startAtk(R, m, t, "swoop", m.def.windup, tg.x, tg.y, { tg });
    } else approach(R, m, tg, t, 0.6);
  },
  bomber(R, m, t, tg, d) {
    if (d <= m.def.range) {
      R.emit(m.x, m.y, ["aoe", "blast", r2(m.x), r2(m.y), r2(m.def.blast), m.def.fuse, 0.3, 1]);
      startAtk(R, m, t, "fuse", m.def.fuse, tg.x, tg.y);
    } else approach(R, m, tg, t, 0.5);
  },
  ranged: (R, m, t, tg, d) => rangedAI(R, m, t, tg, d),
  turret(R, m, t, tg, d) {
    m.f = Math.atan2(tg.y - m.y, tg.x - m.x);
    if (d <= m.def.range && t >= m.nextAtk && losClear(R.world, m.x, m.y, tg.x, tg.y)) startAtk(R, m, t, "shoot", m.def.windup, tg.x, tg.y, { tg });
  },
  shaman(R, m, t, tg, d) {
    rangedAI(R, m, t, tg, d, () => {
      if (t >= m.nextSpecial) {
        m.nextSpecial = t + m.def.raiseCd;
        startAtk(R, m, t, "raise", 0.8, tg.x, tg.y);
        return true;
      }
      return false;
    });
  },
  chanter(R, m, t, tg, d) {
    if (t >= m.nextAura) {
      m.nextAura = t + 1;
      R.forMonsters(m.x, m.y, m.def.aura, (o) => {
        if (o !== m) {
          o.wardUntil = t + 1.6;
        }
      });
    }
    rangedAI(R, m, t, tg, d, () => {
      if (t >= m.nextSpecial) {
        m.nextSpecial = t + 4;
        startAtk(R, m, t, "roar", 0.5, tg.x, tg.y);
        R.emit(m.x, m.y, ["aoe", "rally", r2(m.x), r2(m.y), m.def.aura, 0, 0.6, 0]);
        return true;
      }
      return false;
    });
  },
  brute(R, m, t, tg, d) {
    if (d <= m.def.range + 1.2) {
      if (t >= m.nextAtk) {
        const a = Math.atan2(tg.y - m.y, tg.x - m.x), l = Math.min(d, 2.2), x = m.x + Math.cos(a) * l, y = m.y + Math.sin(a) * l;
        R.emit(x, y, ["aoe", "slam", r2(x), r2(y), m.def.slam, m.def.windup, 0.3, 1]);
        startAtk(R, m, t, "slam", m.def.windup, x, y);
      }
    } else approach(R, m, tg, t, 1.6);
  },
  wraith(R, m, t, tg, d) {
    if (m.phased) {
      const a = tg.f + Math.PI, x = tg.x + Math.cos(a) * 1.4, y = tg.y + Math.sin(a) * 1.4;
      walk(R, m, x, y, m.spd * 1.5, t);
      if (t >= m.phaseAt) {
        m.phased = false;
        m.phaseAt = t + 3.2;
        m.nextAtk = t + 0.5;
        m.ver++;
        R.emit(m.x, m.y, ["matk", m.id, "appear", r2(m.f), r2(m.x), r2(m.y), 0.3]);
      }
    } else {
      if (t >= m.phaseAt && m.rootUntil <= t) {
        m.phased = true;
        m.phaseAt = t + m.def.phase;
        m.ver++;
        R.emit(m.x, m.y, ["matk", m.id, "fade", r2(m.f), r2(m.x), r2(m.y), 0.3]);
        return;
      }
      meleeAI(R, m, t, tg, d);
    }
  }
};
function arenaPlayers(R, alive = true) {
  const a = R.world.pois.arena, out = [];
  for (const p of R.players.values()) if ((!alive || !p.dead) && dist(p.x, p.y, a.x, a.y) < a.r + 3) out.push(p);
  return out;
}
function setBraziers(R, lit) {
  R.braziers.forEach((b, i) => {
    const s = lit === -1 || i === lit ? 1 : 0;
    if (b.s !== s) {
      b.s = s;
      b.ver++;
    }
  });
}
function startEclipse(R, m, dur = 6.5) {
  const t = R.time, a = R.world.pois.arena;
  const lit = Math.floor(Math.random() * 4), b = R.braziers[lit];
  m.eclipse = { until: t + dur, lit };
  m.invulnUntil = t + dur;
  m.atk = null;
  m.dash = null;
  m.busyUntil = t + dur + 0.8;
  m.ver++;
  setBraziers(R, lit);
  R.emitAll(["boss", "eclipse", dur, lit]);
  R.emit(m.x, m.y, ["matk", m.id, "eclipse", r2(m.f), r2(m.x), r2(m.y), dur]);
  R.emit(a.x, a.y, ["aoe", "eclipse", a.x, a.y, a.r, dur, 0.6, 1]);
  R.emit(b.x, b.y, ["aoe", "safe", b.x, b.y, 5.5, 0, dur, 0]);
  for (const p of arenaPlayers(R)) p.send(["sys", "The light is dying \u2014 run to the brazier that still burns!", "boss"]);
}
function endEclipse(R, m) {
  const b = R.braziers[m.eclipse.lit];
  m.eclipse = null;
  for (const p of arenaPlayers(R)) if (dist(p.x, p.y, b.x, b.y) > 6.2) R.hitPlayer(m, p, p.stats.hp * (R.film ? 0.3 : 0.8), { pure: true, flags: HF.GLOAM });
  setBraziers(R, -1);
  R.emitAll(["boss", "eclipse_end"]);
}
function bossPhase(R, m, n) {
  m.phase = n;
  m.ver++;
  R.emitAll(["boss", "phase", n]);
  R.emit(m.x, m.y, ["matk", m.id, "roar", r2(m.f), r2(m.x), r2(m.y), 0.8]);
  if (n === 3) {
    m.enraged = true;
    m.atkCd = 1.5;
    m.spd = 4.4;
  }
}
function bossReset(R, m) {
  const b = R.world.pois.bossSpawn;
  if (m.eclipse) {
    m.eclipse = null;
    setBraziers(R, -1);
    R.emitAll(["boss", "eclipse_end"]);
  }
  m.phase = 0;
  m.hp = m.mhp = m.baseHp || m.mhp;
  m.enraged = false;
  m.atkCd = m.def.atkCd;
  m.spd = m.def.spd;
  m.target = null;
  m.atk = null;
  m.dmgBy.clear();
  m.ecl = 0;
  R.gridRemove(m);
  m.x = b.x;
  m.y = b.y;
  R.gridAdd(m);
  m.ver++;
  R.emitAll(["boss", "reset"]);
  for (const o of R.monsters.values()) if (o.bossAdd && !o.dead) {
    o.dead = true;
    o.removeAt = 0;
    o.ver++;
  }
}
function bossDied(R, m, killer) {
  if (m.eclipse) {
    m.eclipse = null;
    setBraziers(R, -1);
    R.emitAll(["boss", "eclipse_end"]);
  }
  R.emitAll(["boss", "dead"]);
  const names = arenaPlayers(R, false).map((p) => p.name);
  R.sys(`Oruun, the Sun-Eater has fallen to ${names.slice(0, 6).join(", ") || "no one"}. For a moment, there is dawn.`, "boss");
  for (const o of R.monsters.values()) if (o.bossAdd && !o.dead) R.killMonster(o, null);
  for (const p of arenaPlayers(R, false)) if (p.dead) p.revived(0.5);
}
function tickBoss(R, m, t) {
  const ps = arenaPlayers(R);
  if (m.phase === 0) {
    const p = R.nearestPlayer(m.x, m.y, 13.5);
    if (!p) {
      m.noP = 0;
      return;
    }
    m.baseHp = m.baseHp || m.mhp;
    m.mhp = Math.round(m.baseHp * (1 + 0.55 * (ps.length - 1)));
    m.hp = m.mhp;
    m.target = p;
    m.ecl = 0;
    m.nextAtk = t + 1.5;
    m.nextSpecial = t + 5;
    bossPhase(R, m, 1);
    R.emitAll(["say", m.id, "I ate your sun. I will eat your little fire."]);
    return;
  }
  if (!ps.length) {
    m.noP = (m.noP || 0) + DT;
    if (m.noP > 6) bossReset(R, m);
    return;
  }
  m.noP = 0;
  if (m.eclipse) {
    if (t >= m.eclipse.until) endEclipse(R, m);
    return;
  }
  const frac = m.hp / m.mhp;
  if (!R.film) {
    if (m.ecl === 0 && frac < 0.66) {
      m.ecl = 1;
      bossPhase(R, m, 2);
      startEclipse(R, m);
      return;
    }
    if (m.ecl === 1 && frac < 0.33) {
      m.ecl = 2;
      bossPhase(R, m, 3);
      startEclipse(R, m);
      return;
    }
  }
  if (m.atk) {
    if (t >= m.atk.at) {
      const a = m.atk;
      m.atk = null;
      m.busyUntil = t + 0.5;
      RESOLVE[a.key](R, m, a);
    }
    return;
  }
  if (t < m.busyUntil) return;
  let tg = m.target;
  if (!tg || tg.dead || tg.gone || !ps.includes(tg) || Math.random() < 4e-3) tg = m.target = pick(ps);
  const d = dist(m.x, m.y, tg.x, tg.y);
  if (t >= m.nextSpecial) {
    m.nextSpecial = t + (m.phase >= 3 ? 4.5 : 6.5);
    const opts = m.phase >= 2 ? ["lance", "meteor", "summon", "meteor"] : ["lance", "lance", "meteor"];
    if (m.phase >= 3) opts.push("nova", "nova");
    const k = pick(opts);
    if (k === "lance") {
      const v = pick(ps), dir = Math.atan2(v.y - m.y, v.x - m.x);
      R.emit(m.x, m.y, ["line", "bosslance", r2(m.x), r2(m.y), r2(m.x + Math.cos(dir) * 24), r2(m.y + Math.sin(dir) * 24), 3, 1.1, 1]);
      startAtk(R, m, t, "lance", 1.1, v.x, v.y);
    } else if (k === "meteor") {
      startAtk(R, m, t, "meteor", 0.6, tg.x, tg.y);
      const n = Math.min(8, ps.length + 2 + (m.phase >= 3 ? 2 : 0));
      for (let i = 0; i < n; i++) {
        const v = ps[i % ps.length], x = v.x + (i < ps.length ? 0 : (Math.random() - 0.5) * 9), y = v.y + (i < ps.length ? 0 : (Math.random() - 0.5) * 9), delay = 1.3 + i * 0.12;
        R.emit(x, y, ["aoe", "meteor", r2(x), r2(y), 3, delay, 0.4, 1]);
        R.after(delay, () => {
          if (!m.dead) circleHit(R, m, x, y, 3, 1.5, { flags: HF.FIRE });
        });
      }
    } else if (k === "summon") {
      startAtk(R, m, t, "summon", 0.8, tg.x, tg.y);
      const live = [...R.monsters.values()].filter((o) => o.bossAdd && !o.dead).length;
      for (let i = 0; i < Math.min(3, 6 - live); i++) {
        const a = Math.random() * 6.28, o = spawnMonster(R, i === 0 ? "wraith" : "husk", 12, m.x + Math.cos(a) * 5, m.y + Math.sin(a) * 5, 0, null, { bossAdd: true, raised: true });
        o.target = pick(ps);
        o.awake = true;
        R.awake.push(o);
      }
    } else {
      R.emit(m.x, m.y, ["aoe", "nova", r2(m.x), r2(m.y), 8, 1, 0.3, 1]);
      startAtk(R, m, t, "nova", 1, tg.x, tg.y, { r: 8 });
    }
    return;
  }
  if (d <= 5.2) {
    if (t >= m.nextAtk) {
      const dir = Math.atan2(tg.y - m.y, tg.x - m.x);
      R.emit(m.x, m.y, ["cone", "bosscleave", r2(m.x), r2(m.y), r2(dir), 2, 7, 0.9, 1]);
      startAtk(R, m, t, "cleave", 0.9, tg.x, tg.y);
    } else m.f = Math.atan2(tg.y - m.y, tg.x - m.x);
  } else walk(R, m, tg.x, tg.y, m.spd, t);
}

// shared/items.js
function baseStats(baseKey, ilvl) {
  const b = BASES[baseKey];
  const sc = itemScale(ilvl);
  const o = {};
  if (b.dmg) {
    o.dmg = [Math.max(1, Math.round(b.dmg[0] * sc)), Math.max(2, Math.round(b.dmg[1] * sc))];
    o.spd = b.spd;
  }
  if (b.arm) o.arm = Math.max(1, Math.round(b.arm * (1 + 0.16 * (ilvl - 1))));
  return o;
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

// server/items.js
var nextItemId = 1;
var rid = () => "i" + (nextItemId++).toString(36) + Math.floor(Math.random() * 1296).toString(36);
var RARE_A = ["Grim", "Ashen", "Hollow", "Pale", "Cinder", "Dusk", "Bleak", "Ember", "Sorrow", "Gloam", "Vigil", "Soot", "Dread", "Wan", "Kindled", "Mourning", "Brand", "Wither"];
var RARE_B = {
  weapon: ["Bite", "Edge", "Song", "Ruin", "Oath", "Thirst", "Spite", "Verdict", "Howl"],
  offhand: ["Ward", "Bulwark", "Keeper", "Wall", "Promise", "Watch"],
  helm: ["Crown", "Brow", "Visage", "Veil", "Gaze"],
  chest: ["Shroud", "Hide", "Mantle", "Carapace", "Embrace"],
  gloves: ["Grasp", "Clutch", "Touch", "Fists"],
  boots: ["Tread", "Stride", "Path", "March"],
  ring: ["Band", "Loop", "Coil", "Vow", "Knot"],
  amulet: ["Heart", "Eye", "Tear", "Charm", "Token"]
};
var pickW = (arr, wf) => {
  let tot = 0;
  for (const a of arr) tot += wf(a);
  let r = Math.random() * tot;
  for (const a of arr) {
    r -= wf(a);
    if (r <= 0) return a;
  }
  return arr[arr.length - 1];
};
function rollMod(key, ilvl, slot, cls) {
  const d = MODS[key];
  let v = d.v[0] + Math.random() * (d.v[1] - d.v[0]);
  if (d.scale === "lin") v *= 1 + 0.12 * (ilvl - 1);
  else if (d.scale === "slow") v *= 1 + 0.04 * (ilvl - 1);
  if (slot !== "weapon" && key === "dmgPct") v *= 0.55;
  v = d.dec ? Math.round(v * 10) / 10 : Math.max(1, Math.round(v));
  if (key === "skill") {
    const c = cls || Object.keys(CLASSES)[Math.floor(Math.random() * 3)];
    const sk = CLASSES[c].skills[Math.floor(Math.random() * 6)];
    return [key, 1, sk];
  }
  return [key, v];
}
function itemValue(it) {
  return Math.round((6 + it.ilvl * 3.2) * [1, 2.6, 7, 26][it.rar]);
}
function genItem(ilvl, rar, opts = {}) {
  ilvl = Math.max(1, Math.min(30, Math.round(ilvl)));
  if (rar === 3) {
    const pool2 = UNIQUE_IDS.filter((k) => UNIQUES[k].min <= ilvl + 1 && (!opts.slot || BASES[UNIQUES[k].base].slot === opts.slot) && (!opts.cls || !BASES[UNIQUES[k].base].cls || BASES[UNIQUES[k].base].cls === opts.cls || Math.random() < 0.2));
    if (!pool2.length) rar = 2;
    else return makeUnique(pool2[Math.floor(Math.random() * pool2.length)], ilvl);
  }
  let pool = BASE_IDS.filter((k) => BASES[k].min <= ilvl && (!opts.slot || BASES[k].slot === opts.slot));
  if (opts.base) pool = [opts.base];
  if (!pool.length) pool = BASE_IDS.filter((k) => BASES[k].slot === (opts.slot || "ring"));
  const baseKey = pickW(pool, (k) => {
    const b2 = BASES[k];
    let w = 1 + b2.tier * 1.2 + (b2.min >= ilvl - 3 ? 0.6 : 0);
    if (b2.slot === "weapon") w *= 1.6;
    if (b2.cls && opts.cls) w *= b2.cls === opts.cls ? 3.2 : 0.35;
    if (b2.slot === "ring" || b2.slot === "amulet") w *= 0.55;
    return w;
  });
  const b = BASES[baseKey];
  const it = { id: rid(), base: baseKey, slot: b.slot, name: b.name, rar, ilvl, req: Math.max(1, ilvl - 2), mods: [] };
  if (b.cls) it.cls = b.cls;
  Object.assign(it, baseStats(baseKey, ilvl));
  if (b.implicit) for (const m of b.implicit) it.mods.push([m[0], m[1]]);
  if (b.slot === "ring" || b.slot === "amulet") {
    if (rar < 1) it.rar = rar = 1;
  }
  const n = rar === 0 ? 0 : rar === 1 ? 1 + (Math.random() < 0.55 ? 1 : 0) : 3 + (Math.random() < 0.5 ? 1 : 0) + (ilvl >= 8 && Math.random() < 0.4 ? 1 : 0);
  const used = new Set(it.mods.map((m) => m[0]));
  const avail = MOD_IDS.filter((k) => MODS[k].slots.includes(b.slot));
  const prim = b.cls ? CLASSES[b.cls].primary : opts.cls ? CLASSES[opts.cls].primary : null;
  let pre = null, suf = null;
  for (let i = 0; i < n; i++) {
    const cand = avail.filter((k) => !used.has(k));
    if (!cand.length) break;
    const key = pickW(cand, (k) => {
      if (k === "skill") return 0.35;
      if (k === "str" || k === "dex" || k === "wil") return prim ? k === prim ? 1.6 : b.cls ? 0.05 : 0.2 : 0.7;
      if (k === "mf" || k === "gf" || k === "thorns") return 0.5;
      return 1;
    });
    used.add(key);
    const m = rollMod(key, ilvl, b.slot, b.cls || opts.cls);
    it.mods.push(m);
    if (MODS[key].pre && !pre) pre = MODS[key].pre;
    else if (MODS[key].suf && !suf) suf = MODS[key].suf;
  }
  if (rar === 1) it.name = (pre ? pre + " " : "") + b.name + (suf ? " " + suf : "");
  else if (rar === 2) it.name = RARE_A[Math.floor(Math.random() * RARE_A.length)] + " " + RARE_B[b.slot][Math.floor(Math.random() * RARE_B[b.slot].length)];
  it.val = itemValue(it);
  return it;
}
function makeUnique(key, ilvl) {
  const u = UNIQUES[key];
  const b = BASES[u.base];
  ilvl = Math.max(ilvl, u.min);
  const it = { id: rid(), base: u.base, slot: b.slot, name: u.name, rar: 3, ilvl, req: Math.max(1, ilvl - 2), mods: [], u: key };
  if (b.cls) it.cls = b.cls;
  Object.assign(it, baseStats(u.base, ilvl + 1));
  if (b.implicit) for (const m of b.implicit) it.mods.push([m[0], m[1]]);
  for (const m of u.mods) {
    const d = MODS[m[0]];
    let v = m[1];
    if (d.scale === "lin") v *= 1 + 0.05 * (ilvl - u.min);
    const ex = it.mods.find((x) => x[0] === m[0]);
    if (ex) ex[1] += Math.round(v);
    else it.mods.push([m[0], d.dec ? Math.round(v * 10) / 10 : Math.round(v)]);
  }
  it.val = itemValue(it);
  return it;
}
function reforge(it, cls) {
  if (it.rar === 3 || it.rar === 0) return null;
  const n = genItem(it.ilvl, it.rar, { base: it.base, cls });
  n.id = it.id;
  return n;
}
function starterGear(cls) {
  const w = { warden: "shortsword", kindler: "ashstaff", nightjar: "shortbow" }[cls];
  const c = { warden: "hauberk", kindler: "robe", nightjar: "jerkin" }[cls];
  const eq = { weapon: genItem(1, 0, { base: w }), chest: genItem(1, 0, { base: c }) };
  if (cls === "warden") eq.offhand = genItem(1, 0, { base: "buckler" });
  return eq;
}
function validItem(it) {
  if (!it || typeof it !== "object") return false;
  if (!BASES[it.base] || BASES[it.base].slot !== it.slot) return false;
  if (!Array.isArray(it.mods)) return false;
  for (const m of it.mods) if (!Array.isArray(m) || !MODS[m[0]] || typeof m[1] !== "number" || m[0] === "skill" && !SKILLS[m[2]]) return false;
  if (it.u && !UNIQUES[it.u]) return false;
  return typeof it.name === "string" && typeof it.ilvl === "number" && typeof it.rar === "number";
}
function reId(it) {
  it.id = rid();
  return it;
}

// server/realm.js
var CELL = 8;
var r22 = (v) => Math.round(v * 100) / 100;
var Realm = class {
  constructor(name, opts = {}) {
    this.name = name;
    this.film = !!opts.film;
    this.world = getWorld();
    this.time = 0;
    this.tickN = 0;
    this.nextId = 1;
    this.players = /* @__PURE__ */ new Map();
    this.monsters = /* @__PURE__ */ new Map();
    this.loot = /* @__PURE__ */ new Map();
    this.statics = /* @__PURE__ */ new Map();
    this.projs = [];
    this.zones = [];
    this.timers = [];
    this.parties = /* @__PURE__ */ new Map();
    this.nextPartyId = 1;
    this.gw = Math.ceil(this.world.W / CELL);
    this.gh = Math.ceil(this.world.H / CELL);
    this.cells = Array.from({ length: this.gw * this.gh }, () => []);
    this.lastActive = 0;
    for (const n of this.world.pois.npcs) this.addStatic({ k: "n", t: n.id, x: n.x, y: n.y, f: r22(n.f) });
    this.braziers = this.world.pois.braziers.map((b) => this.addStatic({ k: "o", t: "brazier", x: r22(b.x), y: r22(b.y), s: 1 }));
    initMonsters(this, opts);
  }
  id() {
    return this.nextId++;
  }
  addStatic(e) {
    e.id = this.id();
    e.ver = 1;
    this.statics.set(e.id, e);
    return e;
  }
  // ----------------------------------------------------------------- grid
  cellIndex(x, y) {
    let cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    if (cx < 0) cx = 0;
    else if (cx >= this.gw) cx = this.gw - 1;
    if (cy < 0) cy = 0;
    else if (cy >= this.gh) cy = this.gh - 1;
    return cy * this.gw + cx;
  }
  gridAdd(m) {
    m.cell = this.cellIndex(m.x, m.y);
    this.cells[m.cell].push(m);
  }
  gridRemove(m) {
    const c = this.cells[m.cell];
    if (!c) return;
    const i = c.indexOf(m);
    if (i >= 0) {
      c[i] = c[c.length - 1];
      c.pop();
    }
    m.cell = -1;
  }
  gridMove(m) {
    const ci = this.cellIndex(m.x, m.y);
    if (ci !== m.cell) {
      this.gridRemove(m);
      m.cell = ci;
      this.cells[ci].push(m);
    }
  }
  // iterate monsters (alive only unless corpses) whose centre is within r (+ their radius)
  forMonsters(x, y, r, fn, corpses = false) {
    const x0 = Math.max(0, Math.floor((x - r - 2) / CELL)), x1 = Math.min(this.gw - 1, Math.floor((x + r + 2) / CELL));
    const y0 = Math.max(0, Math.floor((y - r - 2) / CELL)), y1 = Math.min(this.gh - 1, Math.floor((y + r + 2) / CELL));
    const out = [];
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const c = this.cells[cy * this.gw + cx];
      for (let i = 0; i < c.length; i++) {
        const m = c[i];
        if (m.dead !== corpses) continue;
        const d = Math.hypot(m.x - x, m.y - y);
        if (d <= r + m.r) out.push(m, d);
      }
    }
    for (let i = 0; i < out.length; i += 2) fn(out[i], out[i + 1]);
  }
  forPlayers(x, y, r, fn, includeDead = false) {
    for (const p of this.players.values()) {
      if (p.dead && !includeDead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d <= r) fn(p, d);
    }
  }
  nearestPlayer(x, y, r) {
    let best = null, bd = r;
    for (const p of this.players.values()) {
      if (p.dead || p.safe) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }
  // ----------------------------------------------------------------- events
  emit(x, y, ev) {
    const R = (VIEW_R + 8) * (VIEW_R + 8);
    for (const p of this.players.values()) {
      const dx = p.x - x, dy = p.y - y;
      if (dx * dx + dy * dy < R) p.evq.push(ev);
    }
  }
  emitAll(ev) {
    for (const p of this.players.values()) p.evq.push(ev);
  }
  sendAll(msg) {
    const s = JSON.stringify(msg);
    for (const p of this.players.values()) p.sendRaw(s);
  }
  sys(text, kind = "info") {
    this.sendAll(["sys", text, kind]);
  }
  after(delay, fn) {
    this.timers.push({ t: this.time + delay, fn });
  }
  nowMs() {
    return Math.round(this.time * 1e3 + Math.min(50, Date.now() - (this.wallTick || Date.now())));
  }
  // ----------------------------------------------------------------- combat: player -> monster
  // Raw damage application. Returns damage dealt.
  hitMonster(p, m, amount, flags = 0, opts = {}) {
    if (m.dead) return 0;
    if (m.phased || m.invulnUntil > this.time) {
      if (!opts.dot) this.emit(m.x, m.y, ["hit", m.id, 0, HF.DODGE, p ? p.id : 0]);
      return 0;
    }
    let dmg = amount;
    if (m.def.block && !opts.dot && !opts.unblockable && m.stunUntil <= this.time && p) {
      const a = Math.atan2((opts.fromY ?? p.y) - m.y, (opts.fromX ?? p.x) - m.x);
      if (Math.abs(angDiff(a, m.f)) < 1.05) {
        dmg *= 1 - m.def.block;
        flags |= HF.BLOCK;
      }
    }
    if (m.wardUntil > this.time) dmg *= 0.45;
    if (m.markUntil > this.time) dmg *= 1 + m.markAmp;
    dmg = Math.max(1, Math.round(dmg));
    m.hp -= dmg;
    m.ver++;
    m.lastHit = this.time;
    if (p) {
      m.dmgBy.add(p.id);
      if (!m.target || m.tauntUntil <= this.time && Math.random() < 0.25 && m.target !== p && dist(m.x, m.y, p.x, p.y) < dist(m.x, m.y, m.target.x, m.target.y)) m.target = p;
      wakeCamp(this, m, p);
      p.combatAt = this.time;
    }
    this.emit(m.x, m.y, ["hit", m.id, dmg, flags, p ? p.id : 0]);
    if (m.hp <= 0) {
      m.hp = 0;
      this.killMonster(m, p);
    }
    return dmg;
  }
  // A player's attack: rolls weapon damage, crits, conditional bonuses and on-hit effects.
  playerAttack(p, m, mult, opts = {}) {
    if (m.dead || p.safe || p.gone) return 0;
    const s = p.stats, t = this.time;
    let dmg = (s.dmg[0] + Math.random() * (s.dmg[1] - s.dmg[0])) * mult * s.dmgMul;
    let flags = opts.flags || 0;
    if (p.cls === "kindler") flags |= HF.FIRE;
    const frac = m.hp / m.mhp;
    if (p.tal.executioner && frac < 0.35) dmg *= 1.4;
    if (p.tal.conflagrate && m.burn && m.burn.until > t) dmg *= 1.25;
    if (p.tal.predator && (m.markUntil > t || m.rootUntil > t || m.slowUntil > t)) dmg *= 1.3;
    if (s.u.vowofashes && p.hp < s.hp * 0.4) dmg *= 1.5;
    if (p.glUntil > t) dmg *= 1.15;
    let crit = false;
    if (!opts.dot) {
      if (p.critNext > t) {
        crit = true;
        if (!opts.multi) p.critNext = 0;
      } else if (s.u.duskfang && m.markUntil > t) crit = true;
      else crit = Math.random() * 100 < s.crit;
      if (crit) {
        dmg *= s.critDmg / 100;
        flags |= HF.CRIT;
      }
      if (crit && !m.def.heavy && !m.def.boss && !opts.multi) {
        opts = Object.assign({ knock: 0.45 }, opts);
        if (m.busyUntil < t + 0.25) m.busyUntil = t + 0.25;
      }
    } else flags |= HF.DOT;
    const dealt = this.hitMonster(p, m, dmg, flags, opts);
    if (dealt > 0 && !opts.dot) {
      let heal = s.loh || 0;
      if (s.u.vowofashes && p.hp < s.hp * 0.4) heal += dealt * 0.06;
      if (heal > 0 && !p.dead) p.heal(heal, true);
      if (opts.gain) p.gainMp(opts.gain);
      if (opts.bleed && !m.dead) this.applyDot(m, p, "bleed", dealt * opts.bleed / 3, 3);
      if (opts.burn && !m.dead) this.applyDot(m, p, "burn", dealt * opts.burn * (p.tal.wildfire ? 1.6 : 1), opts.burnDur || 3);
      if (opts.stun && !m.dead) this.stunMonster(m, opts.stun);
      if (opts.slow && !m.dead) {
        m.slowUntil = Math.max(m.slowUntil, t + opts.slow);
        m.ver++;
      }
      if (opts.knock && !m.dead && !m.def.heavy) this.knock(m, opts.kx ?? p.x, opts.ky ?? p.y, opts.knock);
    }
    return dealt;
  }
  applyDot(m, p, kind, dps, dur) {
    const cur = m[kind];
    if (cur && cur.until > this.time && cur.dps > dps) {
      cur.until = Math.max(cur.until, this.time + dur * 0.6);
      return;
    }
    m[kind] = { until: this.time + dur, dps, src: p, next: this.time + 0.5 };
    m.ver++;
  }
  stunMonster(m, dur) {
    if (m.def.boss) return;
    if (m.def.heavy) dur *= 0.4;
    m.stunUntil = Math.max(m.stunUntil, this.time + dur);
    if (m.atk && !m.atk.unstoppable) {
      m.atk = null;
      m.busyUntil = this.time + 0.3;
    }
    m.dash = null;
    m.ver++;
  }
  knock(e, fx, fy, d) {
    let dx = e.x - fx, dy = e.y - fy;
    const l = Math.hypot(dx, dy) || 1;
    moveCircle(this.world, e, dx / l * d, dy / l * d, e.r || 0.4);
    e.ver++;
    if (e.cell !== void 0) this.gridMove(e);
  }
  killMonster(m, killer) {
    if (m.dead) return;
    m.dead = true;
    m.hp = 0;
    m.deadAt = this.time;
    m.atk = null;
    m.dash = null;
    m.target = null;
    m.ver++;
    this.emit(m.x, m.y, ["die", m.id, killer ? killer.id : 0]);
    onMonsterDeath(this, m, killer);
    if (killer) this.reward(m, killer);
    const linger = m.def.boss ? 12 : 9;
    m.removeAt = this.time + linger;
  }
  // XP, quest credit and personal loot for everyone who earned it.
  reward(m, killer) {
    const elig = /* @__PURE__ */ new Set();
    for (const id of m.dmgBy) {
      const p = this.players.get(id);
      if (p && dist(p.x, p.y, m.x, m.y) < PARTY_XP_R + 10) elig.add(p);
    }
    elig.add(killer);
    const party2 = killer.partyId ? this.parties.get(killer.partyId) : null;
    if (party2) for (const id of party2.members) {
      const p = this.players.get(id);
      if (p && dist(p.x, p.y, m.x, m.y) < PARTY_XP_R) elig.add(p);
    }
    if (m.def.boss) {
      for (const p of this.players.values()) if (dist(p.x, p.y, this.world.pois.arena.x, this.world.pois.arena.y) < this.world.pois.arena.r + 6) elig.add(p);
    }
    const n = elig.size;
    const share = n <= 1 ? 1 : Math.min(1.25, 0.72 + 0.1 * n);
    const baseXp = 1.3 * m.def.xp * (1 + 0.28 * (m.lvl - 1)) * (m.el === 2 ? 4 : m.el === 1 ? 1.5 : 1) * (m.raised ? 0.3 : 1);
    for (const p of elig) {
      const over = p.level - m.lvl;
      const pen = over >= 8 ? 0.08 : over >= 6 ? 0.3 : over >= 4 ? 0.6 : 1;
      p.kills++;
      p.addXp(Math.max(1, Math.round(baseXp * share * pen)));
      p.questKill(m);
      if (p.stats.mpk) p.gainMp(p.stats.mpk);
      if (!m.raised) this.dropFor(p, m, pen);
    }
  }
  dropFor(p, m, pen = 1) {
    const s = p.stats, lvl = m.lvl;
    const mf = 1 + (s.mf || 0) / 100, gf = 1 + (s.gf || 0) / 100;
    const drops = [];
    const boss = !!m.def.boss, leader = m.el === 2;
    if (boss || leader || Math.random() < 0.55) drops.push({ g: Math.max(1, Math.round((3 + lvl * 2.4) * (0.6 + Math.random() * 0.9) * gf * (boss ? 40 : leader ? 6 : 1))) });
    if (Math.random() < (boss ? 1 : leader ? 0.6 : 0.07) && pen > 0.2) drops.push({ fl: 1 });
    let nItems = 0;
    if (boss) nItems = 3;
    else if (leader) nItems = 1 + (Math.random() < 0.5 ? 1 : 0);
    else if (Math.random() < (m.el === 1 ? 0.24 : 0.15) * pen * (m.def.xp >= 24 ? 1.6 : m.def.xp <= 5 ? 0.35 : 1)) nItems = 1;
    for (let i = 0; i < nItems; i++) {
      const r = Math.random();
      let rar;
      if (boss) rar = r < 0.2 * mf ? 3 : 2;
      else if (leader) rar = this.film && i === 0 || r < 0.045 * mf ? 3 : r < 0.4 * mf ? 2 : 1;
      else rar = r < 6e-3 * mf ? 3 : r < 0.06 * mf ? 2 : r < 0.36 * mf ? 1 : 0;
      const it = genItem(lvl + (leader || boss ? 1 : 0) + (Math.random() < 0.2 ? 1 : 0), rar, { cls: Math.random() < 0.75 ? p.cls : void 0 });
      drops.push({ it });
    }
    drops.forEach((d, i) => this.dropLoot(m.x, m.y, d, p.id, i, drops.length));
  }
  dropLoot(x, y, d, ownerId, i = 0, n = 1) {
    const a = Math.random() * 6.28 + i / Math.max(1, n) * 6.28, rr = 0.6 + Math.random() * 1.4 + n * 0.12;
    const e = { x, y };
    moveCircle(this.world, e, Math.cos(a) * rr, Math.sin(a) * rr, 0.3);
    const l = { id: this.id(), k: "l", x: r22(e.x), y: r22(e.y), own: ownerId, ver: 1, expire: this.time + (d.it && d.it.rar >= 2 ? 240 : 120), fx: r22(x), fy: r22(y) };
    if (d.g) l.g = d.g;
    if (d.fl) l.fl = 1;
    if (d.it) l.it = d.it;
    this.loot.set(l.id, l);
    return l;
  }
  // ----------------------------------------------------------------- combat: monster -> player
  // opts: direct (can be dodged / blocked), flags, src monster
  hitPlayer(m, p, amount, opts = {}) {
    if (p.dead || p.safe || p.gone) return 0;
    const t = this.time, s = p.stats;
    const srcId = m ? m.id : 0;
    if (p.evadeUntil > t) {
      this.emit(p.x, p.y, ["hit", p.id, 0, HF.DODGE, srcId]);
      return 0;
    }
    let flags = opts.flags || 0;
    let dmg = amount;
    if (opts.direct) {
      if (Math.random() * 100 < s.dodge) {
        this.emit(p.x, p.y, ["hit", p.id, 0, HF.DODGE, srcId]);
        if (s.u.mothcoat) p.critNext = t + 4;
        return 0;
      }
      if (s.block > 0 && Math.random() * 100 < s.block) {
        flags |= HF.BLOCK;
        dmg *= 0.25;
        if (s.u.paleaegis && m && !m.dead) this.hitMonster(p, m, amount * 3, 0, { dot: true });
      }
    }
    const lvl = opts.lvl || (m ? m.lvl : p.level);
    if (!opts.pure) {
      dmg *= 1 - s.armor / (s.armor + 60 + 14 * lvl);
      if (p.rallyUntil > t) dmg *= 1 - p.rallyDr;
      if (p.tal.laststand && p.hp < s.hp * 0.35) dmg *= 0.6;
      if (s.u.wallguard && !p.path && !p.dash) dmg *= 0.7;
    }
    if (this.film) dmg *= 0.4;
    dmg = Math.max(1, Math.round(dmg));
    if (p.hp - dmg <= 0 && p.tal.phoenix && p.phoenixAt <= t) {
      p.phoenixAt = t + 90;
      p.hp = Math.round(s.hp * 0.4);
      p.evadeUntil = t + 1.2;
      this.emit(p.x, p.y, ["buff", p.id, "phoenix", 1.2]);
      this.emit(p.x, p.y, ["aoe", "stepburst", r22(p.x), r22(p.y), 3.5, 0, 0.5, 0]);
      return 0;
    }
    p.hp -= dmg;
    p.lastHurt = t;
    p.combatAt = t;
    p.ver++;
    if (p.recallAt) {
      p.recallAt = 0;
      p.send(["sys", "Recall interrupted.", "warn"]);
    }
    if (p.reviving) p.reviving = null;
    this.emit(p.x, p.y, ["hit", p.id, dmg, flags, srcId]);
    if (m && !m.dead && opts.direct) {
      if (s.thorns) this.hitMonster(p, m, s.thorns, 0, { dot: true });
      if (m.affix && m.affix.vampiric) {
        m.hp = Math.min(m.mhp, m.hp + m.mhp * 0.05);
        m.ver++;
        this.emit(m.x, m.y, ["hit", m.id, Math.round(m.mhp * 0.05), HF.HEAL, m.id]);
      }
    }
    if (s.u.heartcoal && Math.random() < 0.25 && p.hp > 0) {
      this.emit(p.x, p.y, ["aoe", "heartnova", r22(p.x), r22(p.y), 4.2, 0, 0.4, 0]);
      this.forMonsters(p.x, p.y, 4.2, (mm) => this.playerAttack(p, mm, 1.2, { burn: 0.3 }));
    }
    if (opts.slow) {
      p.slowUntil = Math.max(p.slowUntil, t + opts.slow);
    }
    if (opts.knock) this.knockPlayer(p, opts.kx ?? (m ? m.x : p.x), opts.ky ?? (m ? m.y : p.y), opts.knock);
    if (p.hp <= 0) {
      p.hp = 0;
      p.die(m);
    }
    return dmg;
  }
  knockPlayer(p, fx, fy, d) {
    if (p.dead) return;
    const ox = p.x, oy = p.y;
    let dx = p.x - fx, dy = p.y - fy;
    const l = Math.hypot(dx, dy) || 1;
    moveCircle(this.world, p, dx / l * d, dy / l * d, 0.4);
    p.path = null;
    p.dash = null;
    p.pending = null;
    p.teleported(ox, oy);
  }
  // ----------------------------------------------------------------- projectiles
  // o: {kind, x, y, dir, speed, range, r, team:'p'|'m', owner, onHit(target) -> bool(stop), pierce, homing}
  spawnProj(o) {
    const pr = {
      id: this.id(),
      kind: o.kind,
      x: o.x,
      y: o.y,
      vx: Math.cos(o.dir) * o.speed,
      vy: Math.sin(o.dir) * o.speed,
      speed: o.speed,
      ttl: o.ttl || o.range / o.speed,
      r: o.r || 0.4,
      team: o.team,
      owner: o.owner,
      onHit: o.onHit,
      pierce: o.pierce || 0,
      hit: /* @__PURE__ */ new Set(),
      homing: o.homing || null,
      turn: o.turn || 0,
      onEnd: o.onEnd
    };
    this.projs.push(pr);
    this.emit(o.x, o.y, ["proj", pr.id, pr.kind, r22(pr.x), r22(pr.y), r22(pr.vx), r22(pr.vy), r22(pr.ttl), o.owner ? o.owner.id : 0, pr.homing ? pr.homing.id : 0]);
    return pr;
  }
  tickProjs() {
    const w = this.world;
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const pr = this.projs[i];
      let end = false, hit = 0;
      if (pr.homing) {
        const h = pr.homing;
        if (h.dead || h.gone) pr.homing = null;
        else {
          const want = Math.atan2(h.y - pr.y, h.x - pr.x), cur = Math.atan2(pr.vy, pr.vx);
          const d = angDiff(want, cur), mx = pr.turn * DT;
          const na = cur + Math.max(-mx, Math.min(mx, d));
          pr.vx = Math.cos(na) * pr.speed;
          pr.vy = Math.sin(na) * pr.speed;
        }
      }
      const steps = Math.max(1, Math.ceil(pr.speed * DT / 0.45));
      for (let s = 0; s < steps && !end; s++) {
        pr.x += pr.vx * DT / steps;
        pr.y += pr.vy * DT / steps;
        if (solidAt(w, pr.x, pr.y) >= 2) {
          end = true;
          break;
        }
        if (pr.team === "p") {
          this.forMonsters(pr.x, pr.y, pr.r, (m) => {
            if (end || pr.hit.has(m.id) || m.phased) return;
            pr.hit.add(m.id);
            hit = 1;
            const stop = pr.onHit(m, pr);
            if (stop !== false) {
              if (pr.pierce > 0) pr.pierce--;
              else end = true;
            }
          });
        } else {
          for (const p of this.players.values()) {
            if (p.dead || p.safe || pr.hit.has(p.id)) continue;
            if (dist2(p.x, p.y, pr.x, pr.y) < (pr.r + 0.4) * (pr.r + 0.4)) {
              pr.hit.add(p.id);
              hit = 1;
              pr.onHit(p, pr);
              end = true;
              break;
            }
          }
        }
      }
      pr.ttl -= DT;
      if (pr.ttl <= 0) end = true;
      if (end) {
        if (pr.onEnd) pr.onEnd(pr, hit);
        this.emit(pr.x, pr.y, ["pend", pr.id, r22(pr.x), r22(pr.y), hit]);
        this.projs[i] = this.projs[this.projs.length - 1];
        this.projs.pop();
      }
    }
  }
  // ----------------------------------------------------------------- ground zones
  // z: {kind, x, y, r, dur, tick, hostile, onTick(z), arm}
  addZone(z) {
    z.until = this.time + (z.arm || 0) + z.dur;
    z.next = this.time + (z.arm || 0) + (z.first ?? z.tick);
    this.zones.push(z);
    if (!z.silent) this.emit(z.x, z.y, ["aoe", z.kind, r22(z.x), r22(z.y), r22(z.r), z.arm || 0, z.dur, z.hostile ? 1 : 0]);
    return z;
  }
  tickZones() {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (this.time >= z.until || z.owner && z.owner.gone) {
        this.zones[i] = this.zones[this.zones.length - 1];
        this.zones.pop();
        continue;
      }
      if (this.time >= z.next) {
        z.next += z.tick;
        z.onTick(z);
      }
    }
  }
  // ----------------------------------------------------------------- tick
  tick() {
    this.time += DT;
    this.tickN++;
    this.wallTick = Date.now();
    const t = this.time;
    if (this.timers.length) {
      const due = [];
      for (let i = this.timers.length - 1; i >= 0; i--) if (this.timers[i].t <= t) {
        due.push(this.timers[i]);
        this.timers[i] = this.timers[this.timers.length - 1];
        this.timers.pop();
      }
      due.sort((a, b) => a.t - b.t);
      for (const d of due) {
        try {
          d.fn();
        } catch (e) {
          console.error("timer", e);
        }
      }
    }
    for (const p of this.players.values()) {
      try {
        p.tick();
      } catch (e) {
        console.error("player tick", e);
      }
    }
    tickMonsters(this);
    this.tickProjs();
    this.tickZones();
    if (this.tickN % 20 === 0) {
      for (const l of this.loot.values()) if (t > l.expire) this.loot.delete(l.id);
    }
    if (this.film && this.director) this.director.tick();
    for (const p of this.players.values()) {
      try {
        this.snapshot(p);
      } catch (e) {
        console.error("snapshot", e);
      }
    }
    if (this.players.size) this.lastActive = t;
  }
  entAdd(e) {
    if (e.k === "m") return monsterAdd(e);
    if (e.k === "l") {
      const o = { id: e.id, k: "l", x: e.x, y: e.y };
      if (e.g) o.g = e.g;
      if (e.fl) o.fl = 1;
      if (e.it) o.it = { name: e.it.name, rar: e.it.rar, slot: e.it.slot, base: e.it.base };
      return o;
    }
    if (e.k === "n") return { id: e.id, k: "n", t: e.t, x: e.x, y: e.y, f: e.f };
    return { id: e.id, k: "o", t: e.t, x: e.x, y: e.y, s: e.s };
  }
  snapshot(p) {
    const known = p.known, tn = this.tickN;
    const adds = [], upds = [], rems = [];
    const V2 = VIEW_R * VIEW_R;
    const see = (e, addFn) => {
      const k = known.get(e.id);
      if (k === void 0) {
        adds.push(addFn(e));
        known.set(e.id, e.ver);
      } else if (k !== e.ver) {
        upds.push([e.id, r22(e.x), r22(e.y), r22(e.f || 0), Math.ceil(e.hp || 0), e.k === "o" ? e.s : e.st || 0]);
        known.set(e.id, e.ver);
      }
      p.seen.set(e.id, tn);
    };
    for (const q of this.players.values()) {
      if (q === p || dist2(q.x, q.y, p.x, p.y) < V2) see(q, (e) => e.addMsg());
    }
    const x0 = Math.max(0, Math.floor((p.x - VIEW_R) / CELL)), x1 = Math.min(this.gw - 1, Math.floor((p.x + VIEW_R) / CELL));
    const y0 = Math.max(0, Math.floor((p.y - VIEW_R) / CELL)), y1 = Math.min(this.gh - 1, Math.floor((p.y + VIEW_R) / CELL));
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const c = this.cells[cy * this.gw + cx];
      for (let i = 0; i < c.length; i++) {
        const m = c[i];
        if (dist2(m.x, m.y, p.x, p.y) < V2) see(m, monsterAdd);
      }
    }
    for (const l of this.loot.values()) if ((l.own === 0 || l.own === p.id) && dist2(l.x, l.y, p.x, p.y) < V2) see(l, (e) => this.entAdd(e));
    for (const s of this.statics.values()) if (dist2(s.x, s.y, p.x, p.y) < V2) see(s, (e) => this.entAdd(e));
    if (tn % 4 === 0) {
      for (const [id, st] of p.seen) if (st !== tn) {
        p.seen.delete(id);
        known.delete(id);
        rems.push(id);
      }
    }
    const self = [r22(p.x), r22(p.y), Math.ceil(p.hp), Math.floor(p.mp), p.st, p.ack, Math.round((this.time - p.ackT) * 1e3), r22(p.curSpeed), Math.max(0, Math.round((p.lockUntil - this.time) * 1e3))];
    const evs = p.evq;
    p.evq = [];
    p.sendRaw(JSON.stringify(["snap", Math.round(this.time * 1e3), self, adds, upds, rems, evs]));
  }
};

// server/social.js
var clean = (s, n = 200) => String(s).replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, n);
var byName = (R, name) => {
  const n = String(name || "").toLowerCase();
  for (const p of R.players.values()) if (p.name.toLowerCase() === n) return p;
  return null;
};
function chat(R, p, ch, text, to) {
  if (typeof text !== "string") return;
  const t = Date.now();
  p.chatTimes = p.chatTimes.filter((x) => t - x < 1e4);
  if (p.chatTimes.length >= 8) return p.warn("You are talking too fast.");
  p.chatTimes.push(t);
  text = clean(text);
  if (!text) return;
  const msg = ["chat", { ch: "say", from: p.name, fromId: p.id, text, cls: p.cls }];
  if (ch === "party") {
    const party2 = R.parties.get(p.partyId);
    if (!party2) return p.warn("You are not in a party.");
    msg[1].ch = "party";
    const s = JSON.stringify(msg);
    for (const id of party2.members) {
      const q = R.players.get(id);
      if (q) q.sendRaw(s);
    }
  } else if (ch === "w") {
    const q = byName(R, to);
    if (!q) return p.warn("No one by that name is here.");
    msg[1].ch = "w";
    msg[1].to = q.name;
    const s = JSON.stringify(msg);
    q.sendRaw(s);
    if (q !== p) p.sendRaw(s);
  } else {
    R.sendAll(msg);
    R.emit(p.x, p.y, ["say", p.id, text.slice(0, 90)]);
  }
}
function partyMsg(R, party2) {
  return { id: party2.id, leader: party2.leader, members: party2.members.map((id) => {
    const q = R.players.get(id);
    return q ? { id, name: q.name, cls: q.cls, lvl: q.level } : null;
  }).filter(Boolean) };
}
function broadcastParty(R, party2) {
  const m = JSON.stringify(["party", partyMsg(R, party2)]);
  for (const id of party2.members) {
    const q = R.players.get(id);
    if (q) q.sendRaw(m);
  }
}
function setParty(R, p, id) {
  p.partyId = id;
  p.ver++;
  R.emitAll(["pty", p.id, id]);
}
function leaveParty(R, p, quiet) {
  const party2 = R.parties.get(p.partyId);
  if (!party2) {
    p.partyId = 0;
    return;
  }
  party2.members = party2.members.filter((id) => id !== p.id);
  setParty(R, p, 0);
  if (!quiet) p.send(["party", null]);
  if (party2.members.length <= 1) {
    for (const id of party2.members) {
      const q = R.players.get(id);
      if (q) {
        setParty(R, q, 0);
        q.send(["party", null]);
        q.send(["sys", "Your party has disbanded.", "party"]);
      }
    }
    R.parties.delete(party2.id);
  } else {
    if (party2.leader === p.id) party2.leader = party2.members[0];
    broadcastParty(R, party2);
    for (const id of party2.members) {
      const q = R.players.get(id);
      if (q) q.send(["sys", `${p.name} left the party.`, "party"]);
    }
  }
}
function party(R, p, op, arg2) {
  if (op === "invite") {
    const q = typeof arg2 === "string" ? byName(R, arg2) : R.players.get(arg2);
    if (!q || q === p) return p.warn("No such player.");
    if (q.partyId) return p.warn(`${q.name} is already in a party.`);
    const party2 = R.parties.get(p.partyId);
    if (party2 && party2.leader !== p.id) return p.warn("Only the party leader can invite.");
    if (party2 && party2.members.length >= PARTY_MAX) return p.warn("Your party is full.");
    q.invitesFrom.set(p.id, R.time + 60);
    q.send(["pinv", p.id, p.name]);
    p.send(["sys", `You invited ${q.name}.`, "party"]);
  } else if (op === "accept") {
    const q = R.players.get(arg2);
    if (!q || !(p.invitesFrom.get(arg2) > R.time)) return;
    p.invitesFrom.delete(arg2);
    if (p.partyId) leaveParty(R, p, true);
    let party2 = R.parties.get(q.partyId);
    if (!party2) {
      party2 = { id: R.nextPartyId++, leader: q.id, members: [q.id] };
      R.parties.set(party2.id, party2);
      setParty(R, q, party2.id);
    }
    if (party2.members.length >= PARTY_MAX) return p.warn("That party is full.");
    party2.members.push(p.id);
    setParty(R, p, party2.id);
    broadcastParty(R, party2);
    for (const id of party2.members) {
      const m = R.players.get(id);
      if (m) m.send(["sys", `${p.name} joined the party.`, "party"]);
    }
  } else if (op === "decline") {
    const q = R.players.get(arg2);
    if (p.invitesFrom.delete(arg2) && q) q.send(["sys", `${p.name} declined.`, "party"]);
  } else if (op === "leave") {
    if (p.partyId) leaveParty(R, p);
  } else if (op === "kick") {
    const party2 = R.parties.get(p.partyId), q = R.players.get(arg2);
    if (!party2 || party2.leader !== p.id || !q || q === p || !party2.members.includes(q.id)) return;
    q.send(["sys", "You were removed from the party.", "party"]);
    leaveParty(R, q);
  }
}
function sendPartyPositions(R, p) {
  const party2 = R.parties.get(p.partyId);
  if (!party2) return;
  const rows = [];
  for (const id of party2.members) {
    const q = R.players.get(id);
    if (q && q !== p) rows.push([id, Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10, Math.ceil(q.hp), q.stats.hp, q.level, R.world.zoneAt(q.x, q.y)]);
  }
  p.send(["pm", rows]);
}
function tradeView(p) {
  const tr = p.trade, q = tr.other;
  const side = (s) => ({ items: s.items.map((i) => s.owner.inv[i]).filter(Boolean), gold: s.gold, locked: s.locked, ok: s.ok });
  return { with: { id: q.id, name: q.name }, mine: side(tr.mine), theirs: side(q.trade.mine) };
}
function sendTrade(p) {
  p.send(["trade", tradeView(p)]);
  p.trade.other.send(["trade", tradeView(p.trade.other)]);
}
function unlockBoth(p) {
  for (const s of [p.trade.mine, p.trade.other.trade.mine]) {
    s.locked = false;
    s.ok = false;
  }
}
function cancelTrade(R, p, why) {
  const tr = p.trade;
  if (!tr) return;
  const q = tr.other;
  p.trade = null;
  p.send(["trade", null]);
  if (q && q.trade) {
    q.trade = null;
    q.send(["trade", null]);
    if (why) q.send(["sys", why, "warn"]);
  }
  if (why) p.send(["sys", why, "warn"]);
}
function checkTradeRange(R, p) {
  const q = p.trade && p.trade.other;
  if (q && (q.gone || dist(p.x, p.y, q.x, q.y) > 14)) cancelTrade(R, p, "Trade cancelled: too far apart.");
}
function trade(R, p, op, arg2) {
  if (op === "req") {
    const q2 = typeof arg2 === "string" ? byName(R, arg2) : R.players.get(arg2);
    if (!q2 || q2 === p || p.dead) return p.warn("No such player.");
    if (dist(p.x, p.y, q2.x, q2.y) > 10) return p.warn("You must be closer to trade.");
    if (p.trade || q2.trade) return p.warn("Someone is busy trading.");
    q2.tradeReqFrom.set(p.id, R.time + 45);
    q2.send(["treq", p.id, p.name]);
    p.send(["sys", `You asked ${q2.name} to trade.`, "info"]);
    return;
  }
  if (op === "accept") {
    const q2 = R.players.get(arg2);
    if (!q2 || !(p.tradeReqFrom.get(arg2) > R.time) || p.trade || q2.trade || dist(p.x, p.y, q2.x, q2.y) > 12) return;
    p.tradeReqFrom.delete(arg2);
    p.trade = { other: q2, mine: { owner: p, items: [], gold: 0, locked: false, ok: false } };
    q2.trade = { other: p, mine: { owner: q2, items: [], gold: 0, locked: false, ok: false } };
    return sendTrade(p);
  }
  if (op === "decline") {
    const q2 = R.players.get(arg2);
    if (p.tradeReqFrom.delete(arg2) && q2) q2.send(["sys", `${p.name} declined to trade.`, "info"]);
    return;
  }
  const tr = p.trade;
  if (!tr) return;
  const mine = tr.mine, q = tr.other, theirs = q.trade.mine;
  if (op === "cancel") return cancelTrade(R, p, "Trade cancelled.");
  if (op === "add") {
    if (!Number.isInteger(arg2) || arg2 < 0 || arg2 >= INV_SIZE || !p.inv[arg2] || mine.items.includes(arg2) || mine.items.length >= 8) return;
    mine.items.push(arg2);
    unlockBoth(p);
  } else if (op === "remove") {
    if (!Number.isInteger(arg2) || arg2 < 0 || arg2 >= mine.items.length) return;
    mine.items.splice(arg2, 1);
    unlockBoth(p);
  } else if (op === "gold") {
    if (!Number.isInteger(arg2) || arg2 < 0) return;
    mine.gold = Math.min(arg2, p.gold);
    unlockBoth(p);
  } else if (op === "lock") {
    mine.locked = true;
  } else if (op === "unlock") {
    unlockBoth(p);
  } else if (op === "confirm") {
    if (!mine.locked || !theirs.locked) return p.warn("Both sides must lock first.");
    mine.ok = true;
    if (theirs.ok) return finishTrade(R, p, q);
  } else return;
  sendTrade(p);
}
function finishTrade(R, p, q) {
  const a = p.trade.mine, b = q.trade.mine;
  const give = (s) => s.items.map((i) => s.owner.inv[i]);
  const ai = give(a), bi = give(b);
  const free = (pl, s) => pl.inv.filter((x) => !x).length + s.items.length;
  if (ai.includes(null) || bi.includes(null) || ai.includes(void 0) || bi.includes(void 0) || a.gold > p.gold || b.gold > q.gold || a.gold < 0 || b.gold < 0) return cancelTrade(R, p, "Trade failed.");
  if (free(p, a) < bi.length || free(q, b) < ai.length) return cancelTrade(R, p, "Trade failed: not enough bag space.");
  p.trade = null;
  q.trade = null;
  for (const i of a.items) p.inv[i] = null;
  for (const i of b.items) q.inv[i] = null;
  for (const it of bi) p.inv[p.inv.indexOf(null)] = it;
  for (const it of ai) q.inv[q.inv.indexOf(null)] = it;
  p.gold += b.gold - a.gold;
  q.gold += a.gold - b.gold;
  for (const x of [p, q]) {
    x.invDirty = true;
    x.charDirty = true;
    x.dirty = true;
    x.send(["trade", null]);
    x.send(["sys", "Trade complete.", "loot"]);
  }
  if (R.savePlayer) {
    R.savePlayer(p);
    R.savePlayer(q);
  }
}
function onLeave(R, p) {
  if (p.trade) cancelTrade(R, p, "Trade cancelled: they left.");
  if (p.partyId) leaveParty(R, p, true);
}

// server/player.js
var r23 = (v) => Math.round(v * 100) / 100;
var fin = (v) => typeof v === "number" && Number.isFinite(v);
var isInt = (v) => Number.isInteger(v);
function newCharData(name, cls) {
  const c = CLASSES[cls];
  const skills = {};
  for (const id of c.skills) if (SKILLS[id].lvl <= 1) skills[id] = 1;
  return {
    name,
    cls,
    level: 1,
    xp: 0,
    gold: 25,
    flasks: 3,
    alloc: { str: 0, dex: 0, vit: 0, wil: 0 },
    attrPts: 0,
    skillPts: 0,
    skills,
    talents: [-1, -1, -1],
    wps: ["town"],
    quest: { i: 0, n: 0 },
    inv: new Array(INV_SIZE).fill(null),
    equip: starterGear(cls),
    created: Date.now(),
    kills: 0,
    deaths: 0
  };
}
var Player = class {
  constructor(realm, conn, data) {
    this.realm = realm;
    this.conn = conn;
    this.k = "p";
    this.id = realm.id();
    this.ver = 1;
    this.r = PLAYER_R;
    Object.assign(this, {
      name: data.name,
      cls: data.cls,
      level: data.level,
      xp: data.xp,
      gold: data.gold,
      flasks: data.flasks,
      alloc: data.alloc,
      attrPts: data.attrPts,
      skillPts: data.skillPts,
      skills: data.skills,
      talents: data.talents,
      wps: data.wps,
      quest: data.quest,
      inv: data.inv,
      equip: data.equip,
      created: data.created,
      kills: data.kills || 0,
      deaths: data.deaths || 0,
      tokenHash: data.tokenHash
    });
    const sp = realm.world.pois.spawn;
    this.x = sp.x + (Math.random() - 0.5) * 5;
    this.y = sp.y + (Math.random() - 0.5) * 4;
    this.f = -Math.PI / 2;
    this.path = null;
    this.pi = 0;
    this.pending = null;
    this.dash = null;
    this.lockUntil = 0;
    this.stunUntil = 0;
    this.slowUntil = 0;
    this.rootUntil = 0;
    this.evadeUntil = 0;
    this.rallyUntil = 0;
    this.rallyDr = 0;
    this.critNext = 0;
    this.hasteUntil = 0;
    this.glUntil = 0;
    this.phoenixAt = 0;
    this.lastHurt = -99;
    this.combatAt = -99;
    this.cds = {};
    this.whirl = null;
    this.flaskHeal = null;
    this.recallAt = 0;
    this.reviving = null;
    this.dead = false;
    this.gone = false;
    this.safe = true;
    this.st = 0;
    this.ack = 0;
    this.ackT = 0;
    this.curSpeed = BASE_MOVE;
    this.known = /* @__PURE__ */ new Map();
    this.seen = /* @__PURE__ */ new Map();
    this.evq = [];
    this.partyId = 0;
    this.trade = null;
    this.invitesFrom = /* @__PURE__ */ new Map();
    this.tradeReqFrom = /* @__PURE__ */ new Map();
    this.charDirty = true;
    this.invDirty = true;
    this.gxDirty = false;
    this.dirty = false;
    this.chatTimes = [];
    this.lastSig = "";
    this.trailNext = 0;
    this.zone = 0;
    this.lastWarn = 0;
    this.tal = {};
    this.stats = null;
    this.recalc();
    this.hp = this.stats.hp;
    this.mp = this.stats.mp;
  }
  send(msg) {
    this.conn.send(JSON.stringify(msg));
  }
  sendRaw(s) {
    this.conn.send(s);
  }
  warn(text) {
    if (this.realm.time - this.lastWarn > 0.4) {
      this.lastWarn = this.realm.time;
      this.send(["sys", text, "warn"]);
    }
  }
  addMsg() {
    return { id: this.id, k: "p", n: this.name, c: this.cls, l: this.level, x: r23(this.x), y: r23(this.y), f: r23(this.f), hp: Math.ceil(this.hp), mhp: this.stats.hp, st: this.st, pid: this.partyId, look: lookOf(this.equip) };
  }
  saveData() {
    return {
      name: this.name,
      cls: this.cls,
      level: this.level,
      xp: this.xp,
      gold: this.gold,
      flasks: this.flasks,
      alloc: this.alloc,
      attrPts: this.attrPts,
      skillPts: this.skillPts,
      skills: this.skills,
      talents: this.talents,
      wps: this.wps,
      quest: this.quest,
      inv: this.inv,
      equip: this.equip,
      created: this.created,
      kills: this.kills,
      deaths: this.deaths,
      tokenHash: this.tokenHash,
      saved: Date.now()
    };
  }
  // ------------------------------------------------------------------ stats
  recalc() {
    const c = CLASSES[this.cls], L = this.level;
    const mods = {}, u = {}, skillBonus = {};
    let arm = 0, wdmg = [2, 4], wspd = 1.2;
    for (const slot of SLOTS) {
      const it = this.equip[slot];
      if (!it) continue;
      if (it.arm) arm += it.arm;
      if (it.dmg) {
        wdmg = it.dmg;
        wspd = it.spd;
      }
      if (it.u) u[it.u] = 1;
      for (const m of it.mods) {
        if (m[0] === "skill") skillBonus[m[2]] = (skillBonus[m[2]] || 0) + m[1];
        else mods[m[0]] = (mods[m[0]] || 0) + m[1];
      }
    }
    const A = {};
    for (const k of ATTRS) A[k] = c.attrs[k] + this.alloc[k] + (mods[k] || 0);
    const tal = {};
    this.talents.forEach((ch, tier) => {
      if (ch === 0 || ch === 1) tal[c.talents[tier][ch]] = 1;
    });
    let hp = c.hp + c.hpLvl * (L - 1) + A.vit * 6 + (mods.hp || 0);
    if (tal.ironhide) hp *= 1.1;
    let mp = c.mp + c.mpLvl * (L - 1) + A.wil * 2 + (mods.mp || 0);
    if (tal.warmblood) mp *= 1.2;
    const flat = mods.flatDmg || 0;
    let armor = arm + (mods.armor || 0) + A.str;
    if (tal.ironhide) armor *= 1.25;
    const ranks = {};
    for (const id of c.skills) {
      const b = this.skills[id] || 0;
      ranks[id] = b > 0 ? Math.min(MAX_RANK + 4, b + (skillBonus[id] || 0) + (u.deadsuncrown ? 1 : 0)) : 0;
    }
    this.tal = tal;
    this.stats = {
      hp: Math.round(hp),
      mp: Math.round(mp),
      dmg: [wdmg[0] + flat, wdmg[1] + flat],
      dmgMul: 1 + A[c.primary] * 0.01 + (mods.dmgPct || 0) / 100,
      aps: r23(wspd * (1 + (mods.aspd || 0) / 100)),
      crit: Math.min(75, r23(5 + A.dex * 0.15 + (mods.crit || 0) + (tal.bloodletter ? 8 : 0) + (tal.deadeye ? 12 : 0))),
      critDmg: 150 + (mods.critDmg || 0) + (tal.deadeye ? 35 : 0),
      armor: Math.round(armor),
      dr: Math.round(armor / (armor + 60 + 14 * L) * 100),
      dodge: Math.min(60, r23(A.dex * 0.2 + (mods.dodge || 0) + (tal.fleetfoot ? 10 : 0))),
      block: Math.min(50, mods.block || 0),
      move: r23(BASE_MOVE * Math.min(1.5, 1 + (mods.move || 0) / 100 + (tal.fleetfoot ? 0.12 : 0))),
      regen: r23(0.6 + L * 0.12 + (mods.regen || 0)),
      mpRegen: r23(c.mpRegen * (1 + (mods.mpRegen || 0) / 100 + (tal.warmblood ? 0.4 : 0)) + A.wil * 0.03),
      cdr: Math.min(50, mods.cdr || 0),
      mf: mods.mf || 0,
      gf: mods.gf || 0,
      aoe: mods.aoe || 0,
      loh: mods.loh || 0,
      thorns: mods.thorns || 0,
      mpk: mods.mpk || 0,
      ranks,
      u,
      attrs: A
    };
    if (this.hp > this.stats.hp) this.hp = this.stats.hp;
    if (this.mp > this.stats.mp) this.mp = this.stats.mp;
    this.charDirty = true;
    this.ver++;
  }
  charMsg() {
    const c = CLASSES[this.cls];
    const attrs = {};
    for (const k of ATTRS) attrs[k] = c.attrs[k] + this.alloc[k];
    const s = this.stats;
    return {
      name: this.name,
      cls: this.cls,
      level: this.level,
      xp: this.xp,
      xpNext: xpToNext(this.level),
      gold: this.gold,
      flasks: this.flasks,
      attrs,
      attrPts: this.attrPts,
      skillPts: this.skillPts,
      skills: this.skills,
      talents: this.talents,
      wps: this.wps,
      quest: this.quest && this.quest.i < QUESTS.length ? this.quest : null,
      stats: {
        hp: s.hp,
        mp: s.mp,
        dmg: [Math.round(s.dmg[0] * s.dmgMul), Math.round(s.dmg[1] * s.dmgMul)],
        aps: s.aps,
        crit: s.crit,
        critDmg: s.critDmg,
        armor: s.armor,
        dr: s.dr,
        dodge: s.dodge,
        block: s.block,
        move: s.move,
        regen: s.regen,
        mpRegen: s.mpRegen,
        cdr: s.cdr,
        mf: s.mf,
        gf: s.gf,
        aoe: s.aoe,
        loh: s.loh,
        thorns: s.thorns,
        ranks: s.ranks,
        attrs: s.attrs
      }
    };
  }
  heal(n, quiet) {
    if (this.dead || n <= 0) return;
    const before = this.hp;
    this.hp = Math.min(this.stats.hp, this.hp + n);
    if (!quiet && this.hp - before >= 1) this.realm.emit(this.x, this.y, ["hit", this.id, Math.round(this.hp - before), HF.HEAL, 0]);
  }
  gainMp(n) {
    this.mp = Math.min(this.stats.mp, this.mp + n);
  }
  addXp(n) {
    if (this.level >= MAX_LEVEL) return;
    this.xp += n;
    this.gxDirty = true;
    this.dirty = true;
    while (this.level < MAX_LEVEL && this.xp >= xpToNext(this.level)) {
      this.xp -= xpToNext(this.level);
      this.level++;
      this.attrPts += ATTR_PER_LEVEL;
      this.skillPts += 1;
      for (const id of CLASSES[this.cls].skills) if (SKILLS[id].lvl <= this.level && !this.skills[id]) {
        this.skills[id] = 1;
        this.send(["sys", `New skill: ${SKILLS[id].name}`, "quest"]);
      }
      this.recalc();
      this.hp = this.stats.hp;
      this.mp = this.stats.mp;
      this.realm.emit(this.x, this.y, ["lvl", this.id, this.level]);
      if (TALENT_LEVELS.includes(this.level)) this.send(["sys", "A talent choice is open (K).", "quest"]);
    }
  }
  addGold(n) {
    this.gold = Math.min(2e9, this.gold + Math.max(0, Math.round(n)));
    this.gxDirty = true;
    this.dirty = true;
  }
  // ------------------------------------------------------------------ quests
  questDef() {
    return this.quest && QUESTS[this.quest.i];
  }
  questKill(m) {
    const q = this.questDef();
    if (!q) return;
    if (q.type === "kill" && (q.target === "any" || q.target === m.type)) this.questProgress(1);
    else if (q.type === "elite" && m.el === 2) this.questProgress(1);
    else if (q.type === "boss" && m.def.boss) this.questProgress(1);
  }
  questProgress(n) {
    const q = this.questDef();
    if (!q) return;
    this.quest.n += n;
    this.charDirty = true;
    this.dirty = true;
    if (this.quest.n >= (q.n || 1)) this.questComplete();
  }
  questComplete() {
    const q = this.questDef();
    if (!q) return;
    this.send(["sys", `Quest complete: ${q.title}`, "quest"]);
    this.addGold(q.gold);
    if (q.item) {
      const it = genItem(Math.max(this.level, 1) + 1, q.item, { cls: this.cls, slot: q.item === 3 ? void 0 : Math.random() < 0.5 ? "weapon" : void 0 });
      if (this.addItem(it) < 0) this.realm.dropLoot(this.x, this.y, { it }, this.id);
      else this.send(["sys", `Reward: ${it.name}`, "loot"]);
    }
    this.quest = { i: this.quest.i + 1, n: 0 };
    this.addXp(q.xp);
    this.charDirty = true;
    const nq = this.questDef();
    if (nq) {
      this.send(["sys", `New quest: ${nq.title}`, "quest"]);
      if (nq.type === "reach" && this.wps.includes(nq.target)) this.questComplete();
    } else this.send(["sys", "The Hearth burns a little higher. You have done all that was asked.", "quest"]);
  }
  // ------------------------------------------------------------------ inventory
  addItem(it) {
    const i = this.inv.indexOf(null);
    if (i < 0) return -1;
    this.inv[i] = it;
    this.invDirty = true;
    this.dirty = true;
    return i;
  }
  touchInv() {
    this.invDirty = true;
    this.dirty = true;
    if (this.trade) cancelTrade(this.realm, this, "Trade cancelled: inventory changed.");
  }
  relook() {
    this.realm.emit(this.x, this.y, ["look", this.id, lookOf(this.equip)]);
  }
  // ------------------------------------------------------------------ life and death
  die(src) {
    if (this.dead) return;
    this.dead = true;
    this.hp = 0;
    this.path = null;
    this.pending = null;
    this.dash = null;
    this.whirl = null;
    this.recallAt = 0;
    this.reviving = null;
    this.flaskHeal = null;
    this.deaths++;
    this.diedAt = this.realm.time;
    this.ver++;
    this.realm.emit(this.x, this.y, ["die", this.id, src ? src.id : 0]);
    this.send(["sys", src && src.def ? `You were slain by ${src.name || src.def.name}.` : "You have fallen.", "warn"]);
    if (this.trade) cancelTrade(this.realm, this, "Trade cancelled.");
  }
  revived(frac = 0.4) {
    if (!this.dead) return;
    this.dead = false;
    this.hp = Math.round(this.stats.hp * frac);
    this.mp = Math.max(this.mp, this.stats.mp * 0.3);
    this.evadeUntil = this.realm.time + 2;
    this.ver++;
    this.realm.emit(this.x, this.y, ["rez", this.id]);
  }
  respawn() {
    if (!this.dead) return;
    const sp = this.realm.world.pois.spawn, ox = this.x, oy = this.y;
    this.x = sp.x + (Math.random() - 0.5) * 4;
    this.y = sp.y + (Math.random() - 0.5) * 3;
    this.dead = false;
    this.hp = this.stats.hp;
    this.mp = this.stats.mp;
    this.ver++;
    this.stunUntil = this.slowUntil = this.rootUntil = 0;
    this.teleported(ox, oy);
    this.realm.emit(this.x, this.y, ["rez", this.id]);
  }
  teleported(ox, oy) {
    this.path = null;
    this.pending = null;
    this.dash = null;
    this.ver++;
    const ev = ["tp", this.id, r23(ox), r23(oy), r23(this.x), r23(this.y)];
    this.realm.emit(ox, oy, ev);
    if (dist(ox, oy, this.x, this.y) > 30) this.realm.emit(this.x, this.y, ev);
    if (!this.evq.includes(ev)) this.evq.push(ev);
  }
  teleportTo(x, y) {
    const o = nearestOpen(this.realm.world, x, y, PLAYER_R, 6) || [x, y];
    const ox = this.x, oy = this.y;
    this.x = o[0];
    this.y = o[1];
    this.teleported(ox, oy);
  }
  // ------------------------------------------------------------------ per tick
  tick() {
    const R = this.realm, t = R.time, w = R.world, s = this.stats;
    this.safe = w.inTown(this.x, this.y);
    const ox = this.x, oy = this.y;
    if (!this.dead) {
      let reg = s.regen * (t - this.lastHurt > 5 ? 3 : 1);
      if (this.rallyUntil > t) reg += s.hp * 0.02;
      if (this.safe) reg += s.hp * 0.1;
      if (this.flaskHeal) {
        if (t < this.flaskHeal.until) reg += this.flaskHeal.rate;
        else this.flaskHeal = null;
      }
      if (this.hp < s.hp) this.hp = Math.min(s.hp, this.hp + reg * DT);
      if (this.mp < s.mp) this.mp = Math.min(s.mp, this.mp + s.mpRegen * (this.safe ? 4 : 1) * DT);
      let speed = s.move;
      if (this.slowUntil > t) speed *= 0.6;
      if (this.hasteUntil > t) speed *= 1.3;
      if (this.whirl) speed *= SKILLS.whirl.moveMul;
      this.curSpeed = speed;
      const stunned = this.stunUntil > t;
      if (stunned) {
      } else if (this.dash) {
        const going = dashStep(w, this, DT, PLAYER_R);
        if (this.dashHit) {
          R.forMonsters(this.x, this.y, this.dashHit.width, (m) => {
            if (this.dashHit.set.has(m.id)) return;
            this.dashHit.set.add(m.id);
            R.playerAttack(this, m, this.dashHit.mult, { stun: this.dashHit.stun, knock: this.dashHit.knock });
          });
        }
        if (!going) this.dashHit = null;
      } else if (this.lockUntil <= t) {
        if (this.pending) {
          this.path = this.pending;
          this.pi = 0;
          this.pending = null;
        }
        if (this.path && this.rootUntil <= t) followPath(w, this, speed, DT, PLAYER_R);
      }
      const mdx = this.x - ox, mdy = this.y - oy;
      if (mdx * mdx + mdy * mdy > 1e-5 && this.lockUntil <= t) this.f = Math.atan2(mdy, mdx);
      if (this.whirl) {
        const wh = this.whirl;
        if (t >= wh.until) this.whirl = null;
        else if (t >= wh.next) {
          wh.next += SKILLS.whirl.tick;
          R.emit(this.x, this.y, ["aoe", "whirl", r23(this.x), r23(this.y), r23(wh.r), 0, 0.3, 0]);
          R.forMonsters(this.x, this.y, wh.r, (m) => R.playerAttack(this, m, wh.mult, { gain: 1 }));
        }
      }
      if (s.u.gloamstriders && t >= this.trailNext && (mdx || mdy) && !this.safe) {
        this.trailNext = t + 0.35;
        const me = this;
        R.addZone({ kind: "molten", x: this.x, y: this.y, r: 1.3, dur: 2.5, tick: 0.5, hostile: false, owner: this, onTick(z) {
          R.forMonsters(z.x, z.y, z.r, (m) => R.playerAttack(me, m, 0.3, { dot: true }));
        } });
      }
      if (this.recallAt && t >= this.recallAt) {
        this.recallAt = 0;
        const sp = w.pois.waypoints[0];
        this.teleportTo(sp.x + (Math.random() - 0.5) * 3, sp.y + 2 + Math.random() * 2);
      }
      if (this.reviving) {
        const q = R.players.get(this.reviving.id);
        if (!q || !q.dead || dist(q.x, q.y, this.x, this.y) > 3.6 || this.path) this.reviving = null;
        else if (t >= this.reviving.until) {
          q.revived(0.4);
          this.reviving = null;
          this.send(["sys", `You raised ${q.name}.`, "party"]);
        }
      }
      if (R.tickN % 8 === this.id % 8) {
        for (const wp of w.pois.waypoints) if (!this.wps.includes(wp.id) && dist(wp.x, wp.y, this.x, this.y) < 5) {
          this.wps.push(wp.id);
          this.charDirty = true;
          this.dirty = true;
          R.emit(wp.x, wp.y, ["way", wp.id, this.id]);
          this.send(["sys", `Waystone woken: ${wp.name}`, "quest"]);
          const q = this.questDef();
          if (q && q.type === "reach" && q.target === wp.id) this.questComplete();
        }
      }
    }
    let st = 0;
    if (this.dead) st |= ST.DEAD;
    if (this.stunUntil > t) st |= ST.STUN;
    if (this.slowUntil > t) st |= ST.SLOW;
    if (this.rootUntil > t) st |= ST.ROOT;
    if (this.rallyUntil > t) st |= ST.BUFF;
    if (this.evadeUntil > t) st |= ST.INVULN;
    if (this.recallAt || this.whirl || this.reviving) st |= ST.CHANNEL;
    this.st = st;
    const sig = r23(this.x) + "," + r23(this.y) + "," + Math.ceil(this.hp) + "," + st + "," + r23(this.f);
    if (sig !== this.lastSig) {
      this.lastSig = sig;
      this.ver++;
    }
    if (this.charDirty) {
      this.charDirty = false;
      this.gxDirty = false;
      this.send(["char", this.charMsg()]);
    } else if (this.gxDirty) {
      this.gxDirty = false;
      this.send(["gx", this.xp, this.gold, this.flasks]);
    }
    if (this.invDirty) {
      this.invDirty = false;
      this.send(["inv", { items: this.inv, equip: this.equip }]);
    }
    if (this.partyId && R.tickN % 10 === this.id % 10) sendPartyPositions(R, this);
    if (this.trade && R.tickN % 20 === 0) checkTradeRange(R, this);
  }
  // ------------------------------------------------------------------ input
  setPath(seq, pts) {
    if (isInt(seq)) {
      this.ack = seq;
      this.ackT = this.realm.time;
    }
    if (this.dead) return;
    if (this.recallAt) this.recallAt = 0;
    const t = this.realm.time;
    if (this.lockUntil > t || this.dash) this.pending = pts;
    else {
      this.path = pts;
      this.pi = 0;
      this.pending = null;
    }
  }
  handle(type, a) {
    if (Object.hasOwn(HANDLERS, type)) HANDLERS[type](this, a);
  }
  nearNpc(key) {
    const n = this.realm.world.pois.npcs.find((x) => x.id === key);
    return n && dist(n.x, n.y, this.x, this.y) <= INTERACT_R + 2.5 && !this.dead;
  }
  // ------------------------------------------------------------------ skills
  useSkill(seq, id, tx, ty) {
    const R = this.realm, t = R.time, s = this.stats;
    const sk = Object.hasOwn(SKILLS, id) ? SKILLS[id] : null;
    if (!sk || sk.cls !== this.cls) return;
    const rank = s.ranks[id] || 0;
    if (rank <= 0 || this.dead || this.stunUntil > t || this.dash) return;
    if (this.lockUntil > t + 0.06) return;
    if ((this.cds[id] || 0) > t + 0.05) return;
    if (this.mp < sk.cost) return;
    if (this.safe && R.world.inTown(tx, ty) && !sk.kind.match(/dash|blink/)) {
    }
    if (isInt(seq)) {
      this.ack = seq;
      this.ackT = t;
    }
    this.mp -= sk.cost;
    let cd = sk.cd;
    if (id === "rally" && this.tal.unbroken) cd -= 4;
    if (id === "charge" && this.tal.juggernaut) cd -= 3;
    if (id === "tumble" && this.tal.ghost) cd -= 2;
    cd *= 1 - s.cdr / 100;
    if (cd > 0) {
      this.cds[id] = t + cd;
      this.send(["cd", id, Math.round(cd * 1e3)]);
    }
    const lock = skillLock(sk, s.aps), cast = skillCast(sk, s.aps);
    this.lockUntil = t + lock;
    if (this.path) {
      this.pending = this.path.slice(this.pi);
      this.path = null;
    }
    if (sk.kind !== "channel") {
    } else {
      this.path = this.pending;
      this.pi = 0;
      this.pending = null;
      this.lockUntil = t;
    }
    this.recallAt = 0;
    this.reviving = null;
    let dx = tx - this.x, dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    const dir = d > 0.01 ? Math.atan2(dy, dx) : this.f;
    this.f = dir;
    this.ver++;
    this.combatAt = t;
    R.emit(this.x, this.y, ["cast", this.id, id, r23(dir), r23(tx), r23(ty), r23(lock)]);
    const fire = () => {
      if (!this.dead && !this.gone && this.stunUntil <= R.time) SK[id](this, sk, rank, dir, tx, ty);
    };
    if (cast <= 1e-3) fire();
    else R.after(cast - 1e-3, fire);
  }
};
var M = (sk, rank) => sk.mult + sk.perRank * (rank - 1);
var aoeR = (p, r) => r * (1 + p.stats.aoe / 100);
function clampPoint(p, tx, ty, range) {
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  if (d <= range) return [tx, ty];
  return [p.x + dx / d * range, p.y + dy / d * range];
}
function inArc(p, m, dir, arc, d) {
  return d < 1.1 || Math.abs(angDiff(Math.atan2(m.y - p.y, m.x - p.x), dir)) <= arc / 2;
}
function arrowOpts(p, sk, rank, mult) {
  return { gain: sk.gain || 0, bleed: p.tal.barbed ? 0.35 : 0, burn: p.stats.u.emberwraps && sk.basic ? 0.3 : 0, multi: true, mult };
}
var SK = {
  cleave(p, sk, rank, dir) {
    const R = p.realm, full = !!p.stats.u.oathmaul, mult = M(sk, rank);
    R.emit(p.x, p.y, ["cone", "cleave", r23(p.x), r23(p.y), r23(dir), full ? 6.28 : sk.arc, sk.range, 0, 0]);
    R.forMonsters(p.x, p.y, sk.range, (m, d) => {
      if (!full && !inArc(p, m, dir, sk.arc, d)) return;
      R.playerAttack(p, m, mult, { gain: sk.gain, bleed: p.tal.bloodletter ? 0.4 : 0, burn: p.stats.u.emberwraps ? 0.3 : 0, stun: full && Math.random() < 0.2 ? 0.8 : 0, multi: true });
    });
    p.critNext = 0;
  },
  bash(p, sk, rank, dir) {
    const R = p.realm, mult = M(sk, rank);
    R.emit(p.x, p.y, ["cone", "bash", r23(p.x), r23(p.y), r23(dir), sk.arc, sk.range, 0, 0]);
    R.forMonsters(p.x, p.y, sk.range, (m, d) => {
      if (inArc(p, m, dir, sk.arc, d)) R.playerAttack(p, m, mult, { stun: sk.stun, knock: sk.knock, unblockable: true });
    });
  },
  charge(p, sk, rank, dir, tx, ty) {
    const R = p.realm;
    const len = clamp(dist(p.x, p.y, tx, ty), 4, sk.range);
    p.dash = { dx: Math.cos(dir), dy: Math.sin(dir), left: len, speed: sk.speed };
    p.dashHit = { set: /* @__PURE__ */ new Set(), width: sk.width, mult: M(sk, rank) * (p.tal.juggernaut ? 1.6 : 1), stun: sk.stun, knock: sk.knock };
    R.emit(p.x, p.y, ["line", "charge", r23(p.x), r23(p.y), r23(p.x + Math.cos(dir) * len), r23(p.y + Math.sin(dir) * len), sk.width * 2, 0, 0]);
  },
  rally(p, sk, rank) {
    const R = p.realm, t = R.time, r = aoeR(p, sk.radius);
    R.emit(p.x, p.y, ["aoe", "rally", r23(p.x), r23(p.y), r23(r), 0, 0.6, 0]);
    R.forMonsters(p.x, p.y, r, (m) => {
      if (m.def.boss) return;
      m.tauntUntil = t + sk.taunt;
      m.target = p;
      m.ver++;
    });
    R.forPlayers(p.x, p.y, r + 1, (q) => {
      q.rallyUntil = t + sk.dur;
      q.rallyDr = sk.dr + sk.perRank * (rank - 1);
      R.emit(q.x, q.y, ["buff", q.id, "rally", sk.dur]);
      if (p.tal.unbroken) q.heal(q.stats.hp * 0.2);
    });
  },
  quake(p, sk, rank, dir, tx, ty) {
    const R = p.realm, r = aoeR(p, sk.radius), mult = M(sk, rank);
    const [x, y] = clampPoint(p, tx, ty, sk.range);
    R.emit(x, y, ["aoe", "quake", r23(x), r23(y), r23(r), 0, 0.6, 0]);
    R.forMonsters(x, y, r, (m) => R.playerAttack(p, m, mult, { slow: sk.slow, multi: true, unblockable: true, fromX: x, fromY: y }));
    p.critNext = 0;
  },
  whirl(p, sk, rank) {
    p.whirl = { until: p.realm.time + sk.dur, next: p.realm.time, mult: M(sk, rank), r: aoeR(p, sk.radius) };
    p.realm.emit(p.x, p.y, ["buff", p.id, "whirl", sk.dur]);
  },
  bolt(p, sk, rank, dir) {
    const R = p.realm, mult = M(sk, rank) * (p.tal.kindling ? 1.15 : 1), u = p.stats.u;
    const shoot2 = (x, y, d, forked) => R.spawnProj({
      kind: "ember",
      x,
      y,
      dir: d,
      speed: sk.speed,
      range: forked ? 8 : sk.range,
      r: sk.pr,
      team: "p",
      owner: p,
      pierce: p.tal.kindling && !forked ? 1 : 0,
      onHit(m, pr) {
        R.playerAttack(p, m, mult * (forked ? 0.6 : 1), { burn: u.emberwraps ? 0.3 : 0 });
        if (u.lastcandle) {
          R.emit(m.x, m.y, ["aoe", "blast", r23(m.x), r23(m.y), 2.6, 0, 0.3, 0]);
          R.forMonsters(m.x, m.y, 2.6, (o) => {
            if (o !== m) R.playerAttack(p, o, mult * 0.6, { burn: 0.3 });
          });
        }
        if (u.stormglass && !forked) {
          let n = 0;
          R.forMonsters(m.x, m.y, 7, (o) => {
            if (o === m || n >= 2) return;
            n++;
            const sh = shoot2(m.x, m.y, Math.atan2(o.y - m.y, o.x - m.x), true);
            sh.hit.add(m.id);
          });
        }
      }
    });
    shoot2(p.x + Math.cos(dir) * 0.6, p.y + Math.sin(dir) * 0.6, dir, false);
  },
  flare(p, sk, rank, dir) {
    const R = p.realm, mult = M(sk, rank), range = sk.range * (1 + p.stats.aoe / 200);
    R.emit(p.x, p.y, ["cone", "flare", r23(p.x), r23(p.y), r23(dir), sk.arc, r23(range), 0, 0]);
    R.forMonsters(p.x, p.y, range, (m, d) => {
      if (inArc(p, m, dir, sk.arc, d)) R.playerAttack(p, m, mult, { burn: sk.burn, burnDur: sk.burnDur, multi: true });
    });
    p.critNext = 0;
  },
  step(p, sk, rank, dir, tx, ty) {
    const R = p.realm, ox = p.x, oy = p.y, r = aoeR(p, sk.radius);
    const [nx, ny] = blinkDest(R.world, p.x, p.y, tx, ty, sk.range, PLAYER_R);
    p.x = nx;
    p.y = ny;
    const pend = p.pending;
    p.teleported(ox, oy);
    p.pending = pend;
    R.emit(ox, oy, ["aoe", "stepburst", r23(ox), r23(oy), r23(r), 0, 0.4, 0]);
    R.forMonsters(ox, oy, r, (m) => R.playerAttack(p, m, M(sk, rank), { burn: 0.3, multi: true, fromX: ox, fromY: oy }));
  },
  hearth(p, sk, rank, dir, tx, ty) {
    const R = p.realm, [x, y] = clampPoint(p, tx, ty, sk.range), mult = M(sk, rank);
    const healFrac = sk.heal * (1 + 0.08 * (rank - 1)) * (p.tal.guidinglight ? 1.5 : 1) * sk.tick;
    R.addZone({
      kind: "hearth",
      x,
      y,
      r: aoeR(p, sk.radius),
      dur: sk.dur,
      tick: sk.tick,
      first: 0.05,
      hostile: false,
      owner: p,
      onTick(z) {
        R.forPlayers(z.x, z.y, z.r, (q) => {
          q.heal(q.stats.hp * healFrac);
          if (p.tal.guidinglight) q.glUntil = R.time + 1.2;
        });
        R.forMonsters(z.x, z.y, z.r, (m) => R.playerAttack(p, m, mult, { burn: 0.25, multi: true, fromX: z.x, fromY: z.y }));
      }
    });
  },
  sunfall(p, sk, rank, dir, tx, ty) {
    const R = p.realm, [x, y] = clampPoint(p, tx, ty, sk.range), r = aoeR(p, sk.radius), mult = M(sk, rank);
    R.emit(x, y, ["aoe", "sunfall", r23(x), r23(y), r23(r), sk.delay, 0.5, 0]);
    R.after(sk.delay, () => {
      if (p.gone) return;
      R.forMonsters(x, y, r, (m) => R.playerAttack(p, m, mult, { stun: sk.stun, burn: 0.2, multi: true, unblockable: true, fromX: x, fromY: y }));
    });
  },
  lance(p, sk, rank, dir) {
    const R = p.realm, w = R.world, mult = M(sk, rank);
    let len = sk.range;
    for (let l = 1; l <= sk.range; l += 0.5) if (solidAt(w, p.x + Math.cos(dir) * l, p.y + Math.sin(dir) * l) >= 2) {
      len = l;
      break;
    }
    const ex = p.x + Math.cos(dir) * len, ey = p.y + Math.sin(dir) * len;
    R.emit(p.x, p.y, ["line", "sunlance", r23(p.x), r23(p.y), r23(ex), r23(ey), sk.width, 0, 0]);
    const cx = (p.x + ex) / 2, cy = (p.y + ey) / 2, ux = Math.cos(dir), uy = Math.sin(dir);
    R.forMonsters(cx, cy, len / 2 + 1, (m) => {
      const rx = m.x - p.x, ry = m.y - p.y, along = rx * ux + ry * uy, perp = Math.abs(rx * uy - ry * ux);
      if (along >= -0.5 && along <= len + 0.5 && perp <= sk.width / 2 + m.r) R.playerAttack(p, m, mult, { burn: 0.3, multi: true, unblockable: true });
    });
    p.critNext = 0;
  },
  loose(p, sk, rank, dir) {
    const R = p.realm, u = p.stats.u, o = arrowOpts(p, sk, rank, M(sk, rank));
    const dirs = u.widowwail ? [dir, dir - 0.13, dir + 0.13] : [dir];
    for (const d of dirs) R.spawnProj({
      kind: "arrow",
      x: p.x + Math.cos(d) * 0.5,
      y: p.y + Math.sin(d) * 0.5,
      dir: d,
      speed: sk.speed,
      range: sk.range,
      r: sk.pr,
      team: "p",
      owner: p,
      pierce: u.duskfang ? 99 : p.tal.piercing ? 2 : 0,
      onHit(m) {
        R.playerAttack(p, m, o.mult * (d === dir ? 1 : 0.7), o);
      },
      onEnd() {
        p.critNext = 0;
      }
    });
  },
  volley(p, sk, rank, dir) {
    const R = p.realm, o = arrowOpts(p, sk, rank, M(sk, rank));
    for (let i = 0; i < sk.count; i++) {
      const d = dir + (i / (sk.count - 1) - 0.5) * sk.arc;
      R.spawnProj({
        kind: "arrow",
        x: p.x + Math.cos(d) * 0.5,
        y: p.y + Math.sin(d) * 0.5,
        dir: d,
        speed: sk.speed,
        range: sk.range,
        r: sk.pr,
        team: "p",
        owner: p,
        pierce: p.stats.u.duskfang ? 99 : 0,
        onHit(m) {
          R.playerAttack(p, m, o.mult, o);
        }
      });
    }
    R.after(0.5, () => {
      p.critNext = 0;
    });
  },
  tumble(p, sk, rank, dir, tx, ty) {
    const R = p.realm, t = R.time;
    const len = clamp(dist(p.x, p.y, tx, ty), 3, sk.range);
    p.dash = { dx: Math.cos(dir), dy: Math.sin(dir), left: len, speed: sk.speed };
    p.dashHit = null;
    p.evadeUntil = t + len / sk.speed + 0.12;
    p.critNext = t + sk.critNext;
    p.rootUntil = 0;
    p.slowUntil = 0;
    if (p.tal.ghost) p.hasteUntil = t + 2.3;
    R.emit(p.x, p.y, ["line", "tumble", r23(p.x), r23(p.y), r23(p.x + Math.cos(dir) * len), r23(p.y + Math.sin(dir) * len), 1, 0, 0]);
    R.emit(p.x, p.y, ["buff", p.id, "critnext", sk.critNext]);
  },
  snare(p, sk, rank, dir, tx, ty) {
    const R = p.realm, [x, y] = clampPoint(p, tx, ty, sk.range), mult = M(sk, rank), caught = /* @__PURE__ */ new Set();
    R.addZone({
      kind: "snare",
      x,
      y,
      r: aoeR(p, sk.radius),
      dur: sk.dur,
      tick: sk.tick,
      first: 0.02,
      arm: sk.arm,
      hostile: false,
      owner: p,
      onTick(z) {
        R.forMonsters(z.x, z.y, z.r, (m) => {
          if (!caught.has(m.id)) {
            caught.add(m.id);
            if (!m.def.boss) {
              m.rootUntil = R.time + (m.def.heavy ? sk.root * 0.5 : sk.root);
              if (m.dash) m.dash = null;
            }
          }
          m.slowUntil = Math.max(m.slowUntil, R.time + sk.slow);
          m.ver++;
          R.playerAttack(p, m, mult, { multi: true, bleed: p.tal.barbed ? 0.35 : 0, unblockable: true });
        });
      }
    });
  },
  mark(p, sk, rank, dir, tx, ty) {
    const R = p.realm, [x, y] = clampPoint(p, tx, ty, sk.range), r = aoeR(p, sk.radius);
    R.emit(x, y, ["aoe", "mark", r23(x), r23(y), r23(r), 0, 0.8, 0]);
    R.forMonsters(x, y, r, (m) => {
      m.markUntil = R.time + sk.dur;
      m.markAmp = sk.amp + sk.perRank * (rank - 1);
      m.ver++;
      m.dmgBy.add(p.id);
      if (!m.target) m.target = p;
    });
  },
  barrage(p, sk, rank, dir, tx, ty) {
    const R = p.realm, [x, y] = clampPoint(p, tx, ty, sk.range), mult = M(sk, rank);
    R.addZone({
      kind: "barrage",
      x,
      y,
      r: aoeR(p, sk.radius),
      dur: sk.dur,
      tick: sk.tick,
      first: 0.25,
      hostile: false,
      owner: p,
      onTick(z) {
        R.forMonsters(z.x, z.y, z.r, (m) => R.playerAttack(p, m, mult, { multi: true, bleed: p.tal.barbed ? 0.35 : 0, unblockable: true }));
      }
    });
  }
};
var HANDLERS = {
  mv(p, a) {
    const pts = a[2];
    if (!Array.isArray(pts) || pts.length < 2 || pts.length > 40 || pts.length % 2) return;
    const W = p.realm.world.W, H = p.realm.world.H, path2 = [];
    for (let i = 0; i < pts.length; i += 2) {
      if (!fin(pts[i]) || !fin(pts[i + 1])) return;
      path2.push([clamp(pts[i], 0, W), clamp(pts[i + 1], 0, H)]);
    }
    p.setPath(a[1], path2);
  },
  stop(p, a) {
    if (isInt(a[1])) {
      p.ack = a[1];
      p.ackT = p.realm.time;
    }
    p.path = null;
    p.pending = null;
  },
  sk(p, a) {
    if (typeof a[2] !== "string" || !fin(a[3]) || !fin(a[4])) return;
    p.useSkill(a[1], a[2], clamp(a[3], -50, 500), clamp(a[4], -50, 700));
  },
  pick(p, a) {
    const R = p.realm, l = R.loot.get(a[1]);
    if (!l || p.dead || l.own !== 0 && l.own !== p.id) return;
    if (dist(l.x, l.y, p.x, p.y) > PICKUP_R + 1.2) return;
    if (l.g) p.addGold(l.g);
    else if (l.fl) {
      if (p.flasks >= MAX_FLASKS) return;
      p.flasks++;
      p.gxDirty = true;
      p.dirty = true;
    } else if (l.it) {
      if (p.inv.indexOf(null) < 0) {
        p.warn("Your bag is full.");
        return;
      }
      p.inv[p.inv.indexOf(null)] = l.it;
      p.invDirty = true;
      p.dirty = true;
      p.lootCount = (p.lootCount || 0) + 1;
      if (l.it.rar >= 3 && l.own) R.sys(`${p.name} found ${l.it.name}!`, "loot");
    }
    R.loot.delete(l.id);
    R.emit(l.x, l.y, ["pick", l.id, p.id]);
  },
  use(p, a) {
    const t = p.realm.time;
    if (a[1] !== "flask" || p.dead || p.flasks <= 0 || (p.cds.flask || 0) > t || p.hp >= p.stats.hp) return;
    p.flasks--;
    p.gxDirty = true;
    p.dirty = true;
    p.cds.flask = t + FLASK_CD;
    p.flaskHeal = { until: t + FLASK_DUR, rate: p.stats.hp * FLASK_HEAL / FLASK_DUR };
    p.send(["cd", "flask", FLASK_CD * 1e3]);
    p.realm.emit(p.x, p.y, ["buff", p.id, "flask", FLASK_DUR]);
  },
  equip(p, a) {
    const i = a[1];
    if (!isInt(i) || i < 0 || i >= INV_SIZE || p.dead) return;
    const it = p.inv[i];
    if (!it) return;
    if (it.req > p.level) return p.warn(`Requires level ${it.req}.`);
    if (it.cls && it.cls !== p.cls) return p.warn(`Only a ${CLASSES[it.cls].name} can use that.`);
    p.inv[i] = p.equip[it.slot] || null;
    p.equip[it.slot] = it;
    p.touchInv();
    p.recalc();
    p.relook();
  },
  unequip(p, a) {
    const slot = a[1];
    if (!SLOTS.includes(slot) || !p.equip[slot] || p.dead) return;
    const i = p.inv.indexOf(null);
    if (i < 0) return p.warn("Your bag is full.");
    p.inv[i] = p.equip[slot];
    p.equip[slot] = null;
    p.touchInv();
    p.recalc();
    p.relook();
  },
  dropi(p, a) {
    const i = a[1];
    if (!isInt(i) || i < 0 || i >= INV_SIZE || !p.inv[i] || p.dead) return;
    const it = p.inv[i];
    p.inv[i] = null;
    p.touchInv();
    const l = p.realm.dropLoot(p.x, p.y, { it }, 0);
    p.realm.emit(p.x, p.y, ["drop", l.id, r23(p.x), r23(p.y)]);
  },
  swap(p, a) {
    const i = a[1], j = a[2];
    if (!isInt(i) || !isInt(j) || i < 0 || j < 0 || i >= INV_SIZE || j >= INV_SIZE || i === j) return;
    const tmp = p.inv[i];
    p.inv[i] = p.inv[j];
    p.inv[j] = tmp;
    p.touchInv();
  },
  sell(p, a) {
    const i = a[1];
    if (!isInt(i) || i < 0 || i >= INV_SIZE || !p.inv[i]) return;
    if (!p.nearNpc("quarter") && !p.nearNpc("gambler") && !p.nearNpc("smith")) return p.warn("You must be at a merchant.");
    const it = p.inv[i];
    p.inv[i] = null;
    p.touchInv();
    p.addGold(it.val);
  },
  buy(p, a) {
    let n = a[2];
    if (a[1] !== "flask" || !isInt(n) || n < 1) return;
    if (!p.nearNpc("quarter")) return p.warn("You must be at the Quartermaster.");
    n = Math.min(n, MAX_FLASKS - p.flasks, Math.floor(p.gold / FLASK_PRICE));
    if (n <= 0) return p.warn(p.flasks >= MAX_FLASKS ? "Your belt is full." : "Not enough gold.");
    p.gold -= n * FLASK_PRICE;
    p.flasks += n;
    p.gxDirty = true;
    p.dirty = true;
  },
  gamble(p, a) {
    const slot = a[1];
    if (!GAMBLE_SLOTS.includes(slot)) return;
    if (!p.nearNpc("gambler")) return p.warn("You must be at the Ragpicker.");
    const price = gamblePrice(p.level, slot);
    if (p.gold < price) return p.warn("Not enough gold.");
    if (p.inv.indexOf(null) < 0) return p.warn("Your bag is full.");
    const r = Math.random();
    const rar = r < 0.025 ? 3 : r < 0.16 ? 2 : r < 0.75 ? 1 : 0;
    const it = genItem(p.level + (Math.random() < 0.3 ? 1 : 0), rar, { slot, cls: p.cls });
    p.gold -= price;
    p.gxDirty = true;
    p.addItem(it);
    p.send(["sys", `Old Sable hands you: ${it.name}`, it.rar >= 2 ? "loot" : "info"]);
  },
  reforge(p, a) {
    const i = a[1];
    if (!isInt(i) || i < 0 || i >= INV_SIZE || !p.inv[i]) return;
    if (!p.nearNpc("smith")) return p.warn("You must be at the Bellfounder.");
    const it = p.inv[i];
    const price = it.val * 4 + 50;
    if (it.rar === 0 || it.rar === 3) return p.warn("Brannoch shakes his head. That one cannot be reforged.");
    if (p.gold < price) return p.warn("Not enough gold.");
    const n = reforge(it, p.cls);
    if (!n) return;
    p.gold -= price;
    p.gxDirty = true;
    p.inv[i] = n;
    p.touchInv();
  },
  heal(p) {
    if (!p.nearNpc("keeper")) return;
    p.hp = p.stats.hp;
    p.mp = p.stats.mp;
    p.ver++;
    p.realm.emit(p.x, p.y, ["hit", p.id, 0, HF.HEAL, 0]);
    const L = NPCS.keeper.lines;
    p.send(["dialog", "keeper", L[Math.floor(Math.random() * L.length)]]);
  },
  talk(p, a) {
    const n = Object.hasOwn(NPCS, String(a[1])) ? NPCS[a[1]] : null;
    if (!n || !p.nearNpc(a[1])) return;
    p.send(["dialog", a[1], n.lines[Math.floor(Math.random() * n.lines.length)]]);
  },
  respec(p) {
    if (!p.nearNpc("keeper")) return p.warn("You must be at the Hearthkeeper.");
    const price = 40 * p.level;
    if (p.gold < price) return p.warn("Not enough gold.");
    p.gold -= price;
    p.alloc = { str: 0, dex: 0, vit: 0, wil: 0 };
    p.attrPts = ATTR_PER_LEVEL * (p.level - 1);
    p.skillPts = p.level - 1;
    p.talents = [-1, -1, -1];
    const sk = {};
    for (const id of CLASSES[p.cls].skills) if (SKILLS[id].lvl <= p.level) sk[id] = 1;
    p.skills = sk;
    p.recalc();
    p.dirty = true;
    p.send(["sys", "The fire takes what you knew. Choose again.", "quest"]);
  },
  skillup(p, a) {
    const id = a[1], sk = Object.hasOwn(SKILLS, String(id)) ? SKILLS[id] : null;
    if (!sk || sk.cls !== p.cls || p.skillPts <= 0 || p.level < sk.lvl) return;
    if ((p.skills[id] || 0) >= MAX_RANK) return;
    p.skills[id] = (p.skills[id] || 0) + 1;
    p.skillPts--;
    p.recalc();
    p.dirty = true;
  },
  attr(p, a) {
    const k = a[1];
    let n = a[2] === void 0 ? 1 : a[2];
    if (!ATTRS.includes(k) || !isInt(n) || n < 1) return;
    n = Math.min(n, p.attrPts);
    if (n <= 0) return;
    p.alloc[k] += n;
    p.attrPts -= n;
    p.recalc();
    p.dirty = true;
  },
  talent(p, a) {
    const tier = a[1], ch = a[2];
    if (!isInt(tier) || tier < 0 || tier > 2 || ch !== 0 && ch !== 1) return;
    if (p.level < TALENT_LEVELS[tier] || p.talents[tier] !== -1) return;
    p.talents[tier] = ch;
    p.recalc();
    p.dirty = true;
  },
  wp(p, a) {
    const w = p.realm.world, id = a[1];
    const target = w.pois.waypoints.find((x) => x.id === id);
    if (!target || !p.wps.includes(id) || p.dead) return;
    const here2 = w.pois.waypoints.find((x) => p.wps.includes(x.id) && dist(x.x, x.y, p.x, p.y) <= INTERACT_R + 2.5);
    if (!here2) return p.warn("You must stand at a waystone.");
    if (here2 === target) return;
    p.teleportTo(target.x + (Math.random() - 0.5) * 2, target.y + 1.8);
  },
  recall(p) {
    if (p.dead || p.safe || p.recallAt) return;
    p.path = null;
    p.pending = null;
    p.recallAt = p.realm.time + RECALL_TIME;
    p.realm.emit(p.x, p.y, ["buff", p.id, "recall", RECALL_TIME]);
  },
  respawn(p) {
    if (p.dead && p.realm.time - (p.diedAt || 0) > 1.5) p.respawn();
  },
  revive(p, a) {
    const q = p.realm.players.get(a[1]);
    if (!q || !q.dead || p.dead || dist(q.x, q.y, p.x, p.y) > 3.6) return;
    p.path = null;
    p.pending = null;
    p.reviving = { id: q.id, until: p.realm.time + REVIVE_TIME };
    p.realm.emit(p.x, p.y, ["buff", p.id, "revive", REVIVE_TIME]);
  },
  inspect(p, a) {
    const q = p.realm.players.get(a[1]);
    if (!q) return;
    p.send(["inspect", { id: q.id, name: q.name, cls: q.cls, level: q.level, equip: q.equip }]);
  },
  chat(p, a) {
    chat(p.realm, p, a[1], a[2], a[3]);
  },
  party(p, a) {
    party(p.realm, p, a[1], a[2]);
  },
  trade(p, a) {
    trade(p.realm, p, a[1], a[2]);
  }
};

// server/film.js
function filmCharData(name, cls, role) {
  const skills = {};
  for (const id of CLASSES[cls].skills) skills[id] = 4;
  const equip = {};
  for (const slot of SLOTS) equip[slot] = genItem(13, slot === "weapon" || slot === "chest" || slot === "helm" ? 2 : 1, { slot, cls });
  for (const slot of ["weapon", "offhand"]) {
    if (equip[slot].cls && equip[slot].cls !== cls) {
      let it, n = 0;
      do {
        it = genItem(13, 2, { slot, cls });
      } while (it.cls !== cls && ++n < 60);
      if (it.cls === cls) equip[slot] = it;
      else delete equip[slot];
    }
  }
  if (cls !== "warden" && equip.offhand && equip.offhand.cls !== cls) delete equip.offhand;
  const inv = new Array(INV_SIZE).fill(null);
  if (role === "hero") {
    for (let i = 0; i < 9; i++) inv[i] = genItem(11 + i % 3, i % 4 === 0 ? 2 : i % 2, { cls });
  }
  const prim = CLASSES[cls].primary;
  return {
    name,
    cls,
    level: 14,
    xp: 0,
    gold: 1840,
    flasks: 8,
    alloc: { str: 0, dex: 0, vit: 18, wil: 0, [prim]: 21 },
    attrPts: 0,
    skillPts: 0,
    skills,
    talents: [0, 0, 0],
    wps: ["town", "bridge", "abbey", "altar"],
    quest: { i: 6, n: 0 },
    inv,
    equip,
    created: Date.now(),
    kills: 0,
    deaths: 0
  };
}
var Director = class {
  constructor(realm) {
    this.R = realm;
    this.scene = 0;
    this.t0 = 0;
    this.beat = 0;
  }
  heroOf() {
    for (const p of this.R.players.values()) if (p.filmRole === "hero") return p;
    return null;
  }
  moveParty(x, y, spread = 2.2) {
    let i = 0;
    const n = this.R.players.size;
    for (const p of this.R.players.values()) {
      if (p.dead) p.revived(1);
      p.hp = p.stats.hp;
      p.mp = p.stats.mp;
      const a = i++ / Math.max(1, n) * 6.28;
      if (p.filmRole === "hero") p.teleportTo(x, y);
      else p.teleportTo(x + Math.cos(a) * spread, y + Math.sin(a) * spread + 1.5);
    }
  }
  clearMonsters() {
    for (const m of this.R.monsters.values()) if (!m.dead) {
      m.dead = true;
      m.removeAt = 0;
      m.ver++;
    }
    this.R.loot.clear();
  }
  pack(type, n, x, y, lvl, elite) {
    const R = this.R, out = [];
    const camp = { c: { x, y }, mobs: [], respawnAt: -1 };
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, r = i ? 1 + Math.random() * 3 : 0;
      out.push(spawnMonster(R, type, lvl, x + Math.cos(a) * r, y + Math.sin(a) * r, elite ? i === 0 ? 2 : 1 : 0, camp));
    }
    return out;
  }
  stage(n) {
    const R = this.R, w = R.world;
    if (!Number.isInteger(n) || n < 0 || n > 4) return;
    this.scene = n;
    this.t0 = R.time;
    this.beat = 0;
    if (n === 0) return R.sendAll(["film", n]);
    this.clearMonsters();
    const at = (cx, cy, deg, r) => [cx + Math.sin(deg * Math.PI / 180) * r, cy - Math.cos(deg * Math.PI / 180) * r];
    if (n === 1) {
      const o = w.pois.outside, cx = o.x, cy = o.y - 8;
      this.moveParty(cx, cy);
      this.pack("husk", 7, ...at(cx, cy, -15, 12), 9);
      this.pack("hound", 4, ...at(cx, cy, 55, 12), 9);
      this.pack("ashwing", 5, ...at(cx, cy, -70, 11), 9);
      this.pack("bloat", 3, ...at(cx, cy, 15, 16), 9);
      this.pack("husk", 5, ...at(cx, cy, 105, 11), 9, true);
      this.pack("husk", 6, ...at(cx, cy, -115, 11), 9);
      this.pack("hound", 3, ...at(cx, cy, 165, 9), 9);
    } else if (n === 2) {
      const cy = 240, cx = Math.round(w.roadX(cy)) + 0.5;
      this.moveParty(cx, cy);
      this.pack("brute", 1, ...at(cx, cy, 0, 10), 10, true);
      this.pack("thorn", 5, ...at(cx, cy, 50, 12), 10);
      this.pack("rootling", 10, ...at(cx, cy, -60, 10), 10);
      this.pack("witch", 2, ...at(cx, cy, -20, 15), 10);
      this.pack("hound", 4, ...at(cx, cy, 120, 10), 10);
      this.pack("brute", 2, ...at(cx, cy, -125, 11), 10);
      this.pack("rootling", 8, ...at(cx, cy, 180, 10), 10);
    } else if (n === 3) {
      const b = w.pois.waypoints[2];
      this.moveParty(b.x, b.y - 3);
      this.pack("knight", 5, b.x - 1, b.y - 14, 11, true);
      this.pack("wraith", 4, b.x + 7, b.y - 12, 11);
      this.pack("chanter", 1, b.x - 6, b.y - 17, 11);
      this.pack("eye", 2, b.x + 5, b.y - 19, 11);
      this.pack("husk", 6, b.x - 8, b.y - 9, 11);
    } else if (n === 4) {
      const a = w.pois.arena;
      this.moveParty(a.x, a.y + 9.5, 2.6);
      const boss = spawnBoss(R);
      boss.mhp = boss.hp = Math.round(boss.mhp * 0.55);
      boss.awake = true;
      R.awake.push(boss);
    }
    R.sendAll(["film", n]);
  }
  tick() {
    const R = this.R, dt = R.time - this.t0;
    if (this.scene === 4 && R.boss && !R.boss.dead && R.boss.phase > 0) {
      const b = R.boss;
      if (this.beat === 0 && dt > 6.5) {
        this.beat = 1;
        b.hp = Math.min(b.hp, b.mhp * 0.6);
        b.phase = 2;
        R.emitAll(["boss", "phase", 2]);
        startEclipse(R, b, 5);
      } else if (this.beat === 1 && dt > 12.5) {
        this.beat = 2;
        b.hp = Math.min(b.hp, b.mhp * 0.3);
        b.phase = 3;
        b.enraged = true;
        b.ver++;
        R.emitAll(["boss", "phase", 3]);
      } else if (this.beat === 2 && dt > 17.5) {
        this.beat = 3;
        b.hp = Math.min(b.hp, b.mhp * 0.04);
        b.ver++;
      } else if (this.beat === 3 && dt > 20) {
        this.beat = 4;
        R.killMonster(b, this.heroOf());
      }
    }
  }
};

// server/main.js
var here = import_path.default.dirname((0, import_url.fileURLToPath)(__filename_url));
var root = import_path.default.resolve(here, "..");
var arg = (k, d) => {
  const i = process.argv.indexOf(k);
  if (i >= 0 && process.argv[i + 1]) return process.argv[i + 1];
  const e = process.argv.find((a) => a.startsWith(k + "="));
  return e ? e.slice(k.length + 1) : d;
};
var PORT = parseInt(arg("--port", process.env.PORT || "8080"), 10);
var DATA = import_path.default.resolve(arg("--data", import_path.default.join(root, "data")));
var DIST = import_path.default.resolve(arg("--dist", import_path.default.basename(here) === "dist" ? here : import_path.default.join(root, "dist")));
var CHARS = import_path.default.join(DATA, "chars");
import_fs.default.mkdirSync(CHARS, { recursive: true });
var MAX_PLAYERS = 120;
var MAX_FILM_REALMS = 6;
var main = new Realm("main");
main.savePlayer = (p) => saveChar(p);
var filmRealms = /* @__PURE__ */ new Map();
var hashToken = (t) => import_crypto.default.createHash("sha256").update("lasthearth:" + t).digest("hex");
var charFile = (name) => import_path.default.join(CHARS, name.toLowerCase().replace(/[^a-z0-9_-]/g, "_") + ".json");
function loadChar(name) {
  try {
    return sanitizeChar(JSON.parse(import_fs.default.readFileSync(charFile(name), "utf8")));
  } catch {
    return null;
  }
}
function sanitizeChar(d) {
  if (!d || typeof d.cls !== "string" || !Object.hasOwn(CLASSES, d.cls) || typeof d.name !== "string") return null;
  const int = (v, lo, hi, def) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : def;
  d.level = int(d.level, 1, MAX_LEVEL, 1);
  d.xp = int(d.xp, 0, 1e9, 0);
  d.gold = int(d.gold, 0, 2e9, 0);
  d.flasks = int(d.flasks, 0, MAX_FLASKS, 0);
  d.attrPts = int(d.attrPts, 0, 999, 0);
  d.skillPts = int(d.skillPts, 0, 99, 0);
  const alloc = {};
  for (const k of ATTRS) alloc[k] = int(d.alloc && d.alloc[k], 0, 999, 0);
  d.alloc = alloc;
  const skills = {};
  for (const id of CLASSES[d.cls].skills) {
    const r = int(d.skills && d.skills[id], 0, 10, 0);
    if (r > 0 || SKILLS[id].lvl <= d.level) skills[id] = Math.max(1, r);
  }
  d.skills = skills;
  d.talents = [0, 1, 2].map((i) => d.talents && (d.talents[i] === 0 || d.talents[i] === 1) ? d.talents[i] : -1);
  d.wps = Array.isArray(d.wps) ? d.wps.filter((x) => typeof x === "string").slice(0, 8) : ["town"];
  if (!d.wps.includes("town")) d.wps.push("town");
  d.quest = d.quest && Number.isInteger(d.quest.i) ? { i: Math.max(0, Math.min(QUESTS.length, d.quest.i)), n: int(d.quest.n, 0, 999, 0) } : { i: 0, n: 0 };
  const inv = new Array(INV_SIZE).fill(null);
  if (Array.isArray(d.inv)) d.inv.slice(0, INV_SIZE).forEach((it, i) => {
    if (validItem(it)) inv[i] = reId(it);
  });
  d.inv = inv;
  const eq = {};
  for (const s of SLOTS) {
    const it = d.equip && d.equip[s];
    if (validItem(it) && it.slot === s) eq[s] = reId(it);
  }
  d.equip = eq;
  return d;
}
function saveChar(p) {
  if (p.realm.film || p.noSave) return;
  const f = charFile(p.name), tmp = f + "." + process.pid + ".tmp";
  try {
    import_fs.default.writeFileSync(tmp, JSON.stringify(p.saveData()));
    import_fs.default.renameSync(tmp, f);
    p.dirty = false;
  } catch (e) {
    console.error("save failed", p.name, e.message);
  }
}
function saveAll() {
  for (const p of main.players.values()) saveChar(p);
}
var MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".map": "application/json" };
var server = import_http.default.createServer((req, res) => {
  let u = decodeURIComponent((req.url || "/").split("?")[0]);
  if (u === "/status") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ players: main.players.size, monsters: main.monsters.size, film: filmRealms.size, tickMs: Math.round(tickAvg * 100) / 100, uptime: Math.round(process.uptime()) }));
  }
  if (u === "/") u = "/index.html";
  const f = import_path.default.normalize(import_path.default.join(DIST, u));
  if (!f.startsWith(DIST)) {
    res.writeHead(403);
    return res.end();
  }
  import_fs.default.readFile(f, (err, buf) => {
    if (err) {
      res.writeHead(404, { "content-type": "text/plain" });
      return res.end("not found");
    }
    res.writeHead(200, { "content-type": MIME[import_path.default.extname(f)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(buf);
  });
});
var wss = new import_websocket_server.default({ server, path: "/ws", maxPayload: 8192, perMessageDeflate: false });
var NAME_RE = /^[A-Za-z][A-Za-z0-9_'-]{2,15}$/;
function join(ws, o) {
  if (ws.player) return;
  if (!o || typeof o !== "object") return reject(ws, "Bad hello.");
  const name = String(o.name || "").trim(), cls = o.cls, token = String(o.token || "");
  if (!NAME_RE.test(name)) return reject(ws, "Names are 3 to 16 letters or digits, starting with a letter.");
  if (token.length < 8 || token.length > 128) return reject(ws, "Bad token.");
  let realm = main, data, role = null;
  if (o.film && typeof o.film === "object") {
    const id = String(o.film.id || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 24);
    if (!id) return reject(ws, "Bad film id.");
    if (typeof cls !== "string" || !Object.hasOwn(CLASSES, cls)) return reject(ws, "Choose a class.");
    realm = filmRealms.get(id);
    if (!realm) {
      if (filmRealms.size >= MAX_FILM_REALMS) {
        const [oldId, old] = filmRealms.entries().next().value;
        for (const q of [...old.players.values()]) {
          try {
            q.conn.close();
          } catch {
          }
          leave(q.conn);
        }
        filmRealms.delete(oldId);
      }
      realm = new Realm("film-" + id, { film: true });
      realm.director = new Director(realm);
      filmRealms.set(id, realm);
    }
    if (realm.players.size >= 8) return reject(ws, "That film is full.");
    role = o.film.role === "hero" && ![...realm.players.values()].some((p2) => p2.filmRole === "hero") ? "hero" : "extra";
    data = filmCharData(name, cls, role);
  } else {
    if (main.players.size >= MAX_PLAYERS) return reject(ws, "Lasthearth is full. Try again in a moment.");
    const th = hashToken(token);
    for (const q of main.players.values()) if (q.name.toLowerCase() === name.toLowerCase()) {
      if (q.tokenHash !== th) return reject(ws, "That name belongs to someone else.");
      try {
        q.conn.send(JSON.stringify(["reject", "You joined from somewhere else."]));
        q.conn.close();
      } catch {
      }
      leave(q.conn);
    }
    data = loadChar(name);
    if (data) {
      if (data.tokenHash !== th) return reject(ws, "That name belongs to someone else.");
    } else {
      if (typeof cls !== "string" || !Object.hasOwn(CLASSES, cls)) return reject(ws, "Choose a class.");
      data = newCharData(name, cls);
      data.tokenHash = th;
    }
  }
  const p = new Player(realm, ws, data);
  p.filmRole = role;
  if (realm.film) p.safe = false;
  ws.player = p;
  realm.players.set(p.id, p);
  ws.send(JSON.stringify(["welcome", { id: p.id, time: realm.nowMs(), realm: realm.name, char: p.charMsg(), inv: { items: p.inv, equip: p.equip } }]));
  p.charDirty = false;
  p.invDirty = false;
  if (!realm.film) {
    saveChar(p);
    const q = p.questDef();
    p.send(["sys", `Welcome to Lasthearth, ${p.name}. ${main.players.size} ${main.players.size === 1 ? "soul keeps" : "souls keep"} the fire tonight.`, "info"]);
    if (q) p.send(["sys", `Quest: ${q.title} \u2014 ${q.text}`, "quest"]);
    for (const x of main.players.values()) if (x !== p) x.send(["sys", `${p.name} the ${CLASSES[p.cls].name} has come in from the dark.`, "info"]);
  }
}
function reject(ws, why) {
  try {
    ws.send(JSON.stringify(["reject", why]));
  } catch {
  }
}
function leave(ws) {
  const p = ws.player;
  if (!p || p.gone) return;
  p.gone = true;
  ws.player = null;
  const R = p.realm;
  try {
    onLeave(R, p);
  } catch (e) {
    console.error(e);
  }
  saveChar(p);
  R.players.delete(p.id);
  if (!R.film) for (const x of R.players.values()) x.send(["sys", `${p.name} has gone back into the dark.`, "info"]);
}
wss.on("connection", (ws) => {
  ws.player = null;
  ws.budget = 60;
  ws.alive = true;
  ws.on("pong", () => {
    ws.alive = true;
  });
  ws.on("message", (raw, isBinary) => {
    if (isBinary) return;
    if (--ws.budget < 0) {
      if (ws.budget < -400) ws.close();
      return;
    }
    let m;
    try {
      m = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!Array.isArray(m) || typeof m[0] !== "string") return;
    try {
      const type = m[0];
      if (type === "ping") {
        const R = ws.player ? ws.player.realm : main;
        return ws.send(JSON.stringify(["pong", m[1], R.nowMs()]));
      }
      if (type === "hello") return join(ws, m[1]);
      const p = ws.player;
      if (!p) return;
      if (type === "film") {
        if (p.realm.film && p.filmRole === "hero" && m[1] === "scene") p.realm.director.stage(m[2]);
        return;
      }
      p.handle(type, m);
    } catch (e) {
      console.error("message", m[0], e);
    }
  });
  ws.on("close", () => leave(ws));
  ws.on("error", () => {
  });
});
var tickAvg = 0;
var next = Date.now() + 50;
var lastSave = Date.now();
function loop() {
  const now = Date.now();
  let n = 0;
  while (now >= next && n < 3) {
    const t0 = performance.now();
    try {
      main.tick();
    } catch (e) {
      console.error("tick", e);
    }
    for (const [id, R] of filmRealms) {
      try {
        R.tick();
      } catch (e) {
        console.error("film tick", e);
      }
      if (!R.players.size && R.time - R.lastActive > 5) filmRealms.delete(id);
    }
    tickAvg = tickAvg * 0.98 + (performance.now() - t0) * 0.02;
    next += 50;
    n++;
  }
  if (now - next > 500) next = now + 50;
  for (const ws of wss.clients) ws.budget = Math.min(90, ws.budget + 4);
  if (now - lastSave > 15e3) {
    lastSave = now;
    for (const p of main.players.values()) if (p.dirty) saveChar(p);
  }
  setTimeout(loop, Math.max(1, next - Date.now()));
}
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) {
      ws.terminate();
      continue;
    }
    ws.alive = false;
    try {
      ws.ping();
    } catch {
    }
  }
}, 2e4);
function shutdown() {
  try {
    saveAll();
  } catch {
  }
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
process.on("uncaughtException", (e) => {
  console.error("uncaught", e);
});
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Lasthearth is burning at http://127.0.0.1:${PORT}/  (data: ${DATA})`);
  loop();
});
