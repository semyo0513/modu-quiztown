/* 체험판 전용: 구글 앱스스크립트 기능을 브라우저 안에서 흉내 냅니다.
 * config.js에 GAS_URL을 넣으면 이 파일은 쓰이지 않습니다. 체험 자료는 이 브라우저에만 남습니다. */
(function (G) {
  'use strict';
  var KEY = 'quiztown.demo.v4',
    DB = { sheets: {}, props: {}, files: {} },
    CACHE = {},
    seq = 0,
    timer;
  try {
    DB = JSON.parse(localStorage.getItem(KEY)) || DB;
  } catch (e) {}
  function save() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      try {
        localStorage.setItem(KEY, JSON.stringify({ sheets: DB.sheets, props: DB.props, max: DB.max, files: {} }));
      } catch (e) {}
    }, 300);
  }
  // 실제 시트처럼 숫자·날짜·수식 모양 글자를 바꿔 버리는 것까지 흉내 냅니다.
  function coerce(v) {
    if (typeof v !== 'string') return v;
    if (/^\d+(\.\d+)?$/.test(v)) return Number(v);
    if (/^\d{1,4}-\d{1,2}(-\d{1,2})?/.test(v)) return new Date(0);
    if (/^[=+]/.test(v)) return '#ERROR!';
    return v;
  }
  function Sheet(name) {
    this.name = name;
  }
  Sheet.prototype = {
    d: function () {
      return DB.sheets[this.name];
    },
    getLastRow: function () {
      return this.d().length;
    },
    getMaxRows: function () {
      return (DB.max && DB.max[this.name]) || Math.max(1000, this.d().length);
    },
    insertRowsAfter: function (r, n) {
      DB.max = DB.max || {};
      DB.max[this.name] = this.getMaxRows() + n;
    },
    setFrozenRows: function () {},
    appendRow: function (r) {
      this.d().push(r.map(coerce));
      save();
    },
    clearContents: function () {
      this.d().length = 0;
    },
    getRange: function (r, c, nr, nc) {
      // 실제 시트처럼 없는 줄을 가리키면 오류를 냅니다.
      if (nr < 1 || r + nr - 1 > this.getMaxRows()) throw new Error('getRange 범위 오류: ' + this.name);
      var d = this.d(),
        o = {
          getValues: function () {
            var out = [];
            for (var i = 0; i < nr; i++) {
              var row = d[r - 1 + i] || [];
              out.push(row.slice(c - 1, c - 1 + nc));
              while (out[i].length < nc) out[i].push('');
            }
            return out;
          },
          setValues: function (v) {
            v.forEach(function (row, i) {
              d[r - 1 + i] = d[r - 1 + i] || [];
              row.forEach(function (x, j) {
                d[r - 1 + i][c - 1 + j] = coerce(x);
              });
            });
            save();
            return o;
          },
          setNumberFormat: function () {
            return o;
          },
          setFormulas: function (v) {
            // 구글 시세 함수만 흉내 냅니다. 값은 __demoQuote가 만든 연습용 숫자입니다.
            var ask = function (f, row) {
              var m = String(f).match(/^="([^"]+)"$/);
              if (m) return m[1];
              m = String(f).match(/^=GOOGLEFINANCE\("([^"]+)","(\w+)"\)$/);
              if (m) {
                var q = G.__demoQuote && G.__demoQuote(m[1]);
                return q ? q[m[2]] : '#N/A';
              }
              return row[4] === 'KRW' ? 1 : row[4] === 'USD' ? 1300 : '#N/A';
            };
            return o.setValues(
              v.map(function (row) {
                var out = [];
                row.forEach(function (f) {
                  out.push(ask(f, out));
                });
                return out;
              })
            );
          },
          setFontWeight: function () {
            return o;
          },
          setBackground: function () {
            return o;
          }
        };
      return o;
    }
  };
  G.SpreadsheetApp = {
    flush: function () {},
    getActiveSpreadsheet: function () {
      return {
        getSheetByName: function (n) {
          return DB.sheets[n] ? new Sheet(n) : null;
        },
        insertSheet: function (n) {
          DB.sheets[n] = [];
          return new Sheet(n);
        }
      };
    }
  };
  G.PropertiesService = {
    getScriptProperties: function () {
      return {
        getProperty: function (k) {
          return k in DB.props ? DB.props[k] : null;
        },
        setProperty: function (k, v) {
          DB.props[k] = String(v);
          save();
        },
        deleteProperty: function (k) {
          delete DB.props[k];
          save();
        }
      };
    }
  };
  function cget(k) {
    var c = CACHE[k];
    return c && c.t > Date.now() ? c.v : null;
  }
  G.CacheService = {
    getScriptCache: function () {
      return {
        get: cget,
        put: function (k, v, s) {
          CACHE[k] = { v: String(v), t: Date.now() + (s || 600) * 1000 };
        },
        remove: function (k) {
          delete CACHE[k];
        },
        getAll: function (ks) {
          var o = {};
          ks.forEach(function (k) {
            var v = cget(k);
            if (v !== null) o[k] = v;
          });
          return o;
        }
      };
    }
  };
  G.LockService = {
    getScriptLock: function () {
      return {
        tryLock: function () {
          return true;
        },
        releaseLock: function () {}
      };
    }
  };
  G.ContentService = {
    MimeType: { JSON: 'json' },
    createTextOutput: function (s) {
      var o = {
        text: s,
        setMimeType: function () {
          return o;
        }
      };
      return o;
    }
  };
  G.Logger = G.Logger || { log: function () {} };
  G.UrlFetchApp = {
    fetch: function (u) {
      if (G.__demoFetch)
        return {
          getContentText: function () {
            return G.__demoFetch(u);
          }
        };
      throw new Error('체험판에서는 바깥 서버를 부르지 않습니다.');
    }
  };
  // 파일: 체험판에서는 메모리에만 둡니다.
  function Blob_(b, m, n) {
    this.b = b;
    this.m = m;
    this.n = n;
  }
  Blob_.prototype = {
    getBytes: function () {
      return this.b;
    },
    getContentType: function () {
      return this.m;
    }
  };
  function folder() {
    return {
      getId: function () {
        return 'root';
      },
      getFoldersByName: function () {
        return {
          hasNext: function () {
            return true;
          },
          next: folder
        };
      },
      createFolder: folder,
      createFile: function (bl) {
        var id = 'f' + ++seq + Date.now();
        DB.files[id] = bl;
        return {
          getId: function () {
            return id;
          }
        };
      }
    };
  }
  G.DriveApp = {
    getFolderById: folder,
    createFolder: folder,
    getFileById: function (id) {
      if (!DB.files[id]) throw new Error('no file');
      return {
        getBlob: function () {
          return DB.files[id];
        }
      };
    }
  };
  // SHA-256과 HMAC (앱스스크립트처럼 부호 있는 바이트 배열을 돌려줌)
  var K = [],
    H0 = [];
  (function () {
    for (var n = 2, i = 0; i < 64; n++) {
      for (var p = true, f = 2; f * f <= n; f++)
        if (n % f === 0) {
          p = false;
          break;
        }
      if (!p) continue;
      if (i < 8) H0[i] = (Math.pow(n, 0.5) * 4294967296) | 0;
      K[i++] = (Math.pow(n, 1 / 3) * 4294967296) | 0;
    }
  })();
  function sha(b) {
    var l = b.length,
      m = b.concat([128]);
    while (m.length % 64 !== 56) m.push(0);
    var bits = l * 8;
    for (var i = 7; i >= 0; i--) m.push(i > 3 ? 0 : (bits >>> (i * 8)) & 255);
    var h = H0.slice(),
      w = new Array(64);
    for (var o = 0; o < m.length; o += 64) {
      for (i = 0; i < 16; i++) w[i] = (m[o + i * 4] << 24) | (m[o + i * 4 + 1] << 16) | (m[o + i * 4 + 2] << 8) | m[o + i * 4 + 3];
      for (; i < 64; i++) {
        var x = w[i - 15],
          y = w[i - 2];
        w[i] =
          (w[i - 16] +
            (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) +
            w[i - 7] +
            (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10))) |
          0;
      }
      var a = h.slice();
      for (i = 0; i < 64; i++) {
        var e = a[4],
          t1 = (a[7] + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & a[5]) ^ (~e & a[6])) + K[i] + w[i]) | 0,
          z = a[0],
          t2 = ((((z >>> 2) | (z << 30)) ^ ((z >>> 13) | (z << 19)) ^ ((z >>> 22) | (z << 10))) + ((z & a[1]) ^ (z & a[2]) ^ (a[1] & a[2]))) | 0;
        a = [(t1 + t2) | 0, a[0], a[1], a[2], (a[3] + t1) | 0, a[4], a[5], a[6]];
      }
      for (i = 0; i < 8; i++) h[i] = (h[i] + a[i]) | 0;
    }
    var out = [];
    h.forEach(function (v) {
      for (var j = 3; j >= 0; j--) out.push((v >>> (j * 8)) & 255);
    });
    return out;
  }
  function utf(s) {
    if (Array.isArray(s))
      return s.map(function (v) {
        return v & 255;
      });
    return Array.prototype.slice.call(new TextEncoder().encode(String(s)));
  }
  function signed(a) {
    return a.map(function (v) {
      return v > 127 ? v - 256 : v;
    });
  }
  function hmac(m, k) {
    k = utf(k);
    m = utf(m);
    if (k.length > 64) k = sha(k);
    while (k.length < 64) k.push(0);
    return sha(
      k
        .map(function (v) {
          return v ^ 92;
        })
        .concat(
          sha(
            k
              .map(function (v) {
                return v ^ 54;
              })
              .concat(m)
          )
        )
    );
  }
  function b64(a) {
    var s = '';
    utf(a).forEach(function (v) {
      s += String.fromCharCode(v);
    });
    return btoa(s);
  }
  G.Utilities = {
    DigestAlgorithm: { SHA_256: 1 },
    computeDigest: function (_, s) {
      return signed(sha(utf(s)));
    },
    computeHmacSha256Signature: function (m, k) {
      return signed(hmac(m, k));
    },
    base64Encode: b64,
    base64EncodeWebSafe: function (a) {
      return b64(a).replace(/\+/g, '-').replace(/\//g, '_');
    },
    base64Decode: function (s) {
      return signed(
        Array.prototype.map.call(atob(s), function (c) {
          return c.charCodeAt(0);
        })
      );
    },
    getUuid: function () {
      return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () {
        return ((Math.random() * 16) | 0).toString(16);
      });
    },
    formatDate: function (d) {
      return new Date(d.getTime() + 9 * 3600000).toISOString().slice(0, 19).replace('T', ' ');
    },
    newBlob: function (b, m, n) {
      return new Blob_(b, m, n);
    }
  };
  G.__demoReset = function () {
    clearTimeout(timer);
    DB = { sheets: {}, props: {}, files: {} };
    CACHE = {};
    try {
      localStorage.removeItem(KEY);
    } catch (e) {}
  };
})(typeof window === 'undefined' ? globalThis : window);
