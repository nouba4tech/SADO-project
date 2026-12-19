// Fonctions absentes des anciens navigateurs (Chrome 80 à 92, iOS 13 à 15), chargées avant le reste.
(function () {
  function define(target, name, value) {
    if (!target[name]) Object.defineProperty(target, name, { value: value, writable: true, configurable: true });
  }
  function at(index) {
    var i = Math.trunc(index) || 0;
    return this[i < 0 ? this.length + i : i];
  }
  define(Array.prototype, "at", at);
  define(String.prototype, "at", at);
  if (window.Int8Array) define(Object.getPrototypeOf(Int8Array.prototype), "at", at);
  define(Object, "hasOwn", function (object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  });
  define(String.prototype, "replaceAll", function (search, replacement) {
    return search instanceof RegExp ? this.replace(search, replacement) : this.split(search).join(replacement);
  });
  define(Promise, "any", function (promises) {
    return new Promise(function (resolve, reject) {
      var list = Array.from(promises), left = list.length;
      if (!left) reject(new Error("All promises were rejected"));
      list.forEach(function (p) {
        Promise.resolve(p).then(resolve, function () { if (--left === 0) reject(new Error("All promises were rejected")); });
      });
    });
  });
  define(Promise, "allSettled", function (promises) {
    return Promise.all(Array.from(promises, function (p) {
      return Promise.resolve(p).then(
        function (value) { return { status: "fulfilled", value: value }; },
        function (reason) { return { status: "rejected", reason: reason }; }
      );
    }));
  });
  define(window, "globalThis", window);
  define(window, "queueMicrotask", function (callback) { Promise.resolve().then(callback); });
  if (window.crypto) define(window.crypto, "randomUUID", function () {
    return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, function (c) {
      return (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16);
    });
  });
})();
