/* No-op: infinite gallery load needs WordPress admin-ajax; all static items already in HTML. */
(function () {
  if (typeof window.tgAjax === "undefined") {
    window.tgAjax = { ajaxurl: "", ajax_nonce: "" };
  }
})();
