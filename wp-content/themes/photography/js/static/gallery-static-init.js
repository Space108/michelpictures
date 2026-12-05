/* Static replacement for ThemeGoods photography admin-ajax gallery scripts. */
(function ($) {
  function revealGallery($wrap) {
    $wrap.find(".gallery_type").addClass("fade-in").css("opacity", "1");
    $wrap.find("img.preview").css({ opacity: "1", visibility: "visible" });
  }

  function gutterFor($wrap) {
    var raw = $wrap.attr("data-gutter");
    var g = parseInt(raw, 10);
    // Theme zeros margin-right on .element.masonry; spacing comes from masonry gutter.
    // Shortcode dumps often omit data-gutter — default 30 matches ThemeGoods.
    return isNaN(g) ? 30 : g;
  }

  function layout($wrap) {
    try {
      if (!$.fn.masonry) return;
      if ($wrap.data("masonry")) {
        $wrap.masonry("destroy");
      }
      $wrap.masonry({
        itemSelector: ".element",
        columnWidth: ".element",
        gutter: gutterFor($wrap),
        percentPosition: true,
        transitionDuration: 0,
      });
    } catch (e) {}
    revealGallery($wrap);
    $(window).trigger("hwparallax.reconfigure");
  }

  function initMasonry($wrap) {
    var run = function () {
      layout($wrap);
    };
    if ($.fn.imagesLoaded) {
      $wrap.imagesLoaded().always(function () {
        setTimeout(run, 200);
      });
      // progressive reflow while large originals still decode
      $wrap.find("img.preview").on("load error", function () {
        if ($wrap.data("masonry")) {
          try {
            $wrap.masonry("layout");
          } catch (e) {}
        }
        revealGallery($wrap);
      });
    } else {
      setTimeout(run, 200);
    }
    $(window).on("load", function () {
      setTimeout(run, 50);
    });
    // safety: never leave tiles invisible / unlaid
    setTimeout(run, 800);
    setTimeout(run, 2000);
  }

  function initFlexsliders() {
    $(".flexslider").each(function () {
      var $slider = $(this);
      if ($slider.data("flexslider")) return;
      var h = parseInt($slider.attr("data-height") || "0", 10);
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
