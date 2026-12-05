/* Static replacement for ThemeGoods photography admin-ajax gallery scripts. */
(function ($) {
  function revealGallery($wrap) {
    $wrap.find(".gallery_type").addClass("fade-in").css("opacity", "1");
  }

  function initMasonry($wrap) {
    var gutter = parseInt($wrap.attr("data-gutter") || "30", 10);
    if (isNaN(gutter)) gutter = 30;
    var run = function () {
      try {
        if ($.fn.masonry) {
          if ($wrap.data("masonry")) {
            $wrap.masonry("destroy");
          }
          $wrap.masonry({
            itemSelector: ".element",
            columnWidth: ".element",
            gutter: gutter,
            percentPosition: true,
            transitionDuration: 0,
          });
        }
      } catch (e) {}
      revealGallery($wrap);
      $(window).trigger("hwparallax.reconfigure");
    };
    if ($.fn.imagesLoaded) {
      $wrap.imagesLoaded().always(function () {
        setTimeout(run, 150);
      });
    } else {
      setTimeout(run, 150);
    }
    // safety: never leave tiles invisible
    setTimeout(function () {
      revealGallery($wrap);
    }, 1200);
  }

  function initFlexsliders() {
    $(".flexslider").each(function () {
      var $slider = $(this);
      if ($slider.data("flexslider")) return;
      var h = parseInt($slider.attr("data-height") || "0", 10);
      // ensure slides are not stuck display:none before plugin paints
      $slider.find(".slides > li").css("display", "block");
      if ($.fn.flexslider) {
        $slider.flexslider({
          animation: "fade",
          slideshow: true,
          controlNav: false,
          directionNav: true,
          slideshowSpeed: 5000,
          animationSpeed: 600,
          smoothHeight: true,
          start: function () {
            $(window).trigger("hwparallax.reconfigure");
          },
        });
      } else {
        $slider.find(".slides > li").show().first().siblings().hide();
      }
      if (h > 0) {
        $slider.find(".slides > li").css("min-height", h + "px");
      }
    });
  }

  $(function () {
    $(".portfolio_filter_wrapper").each(function () {
      initMasonry($(this));
    });
    initFlexsliders();
  });
})(jQuery);
