
/* =========================================================
   AUTOMAGIKA INDUSTRIES — VERSION 2.0
   Main interaction controller
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {

    /* -------------------------
       01. THEME SYSTEM
    ------------------------- */

    const themeToggle = document.getElementById("themeToggle");
    const themeIcon = document.querySelector(".theme-icon");
    const themeMeta = document.querySelector('meta[name="theme-color"]');

    const root = document.documentElement;

    function getCurrentTheme() {
        return root.dataset.theme || "dark";
    }

    function updateThemeInterface(theme) {
        if (!themeToggle || !themeIcon) return;

        const isDark = theme === "dark";

        themeIcon.textContent = isDark ? "☾" : "☀";

        themeToggle.setAttribute(
            "aria-label",
            isDark ? "Switch to light mode" : "Switch to dark mode"
        );

        themeToggle.setAttribute(
            "title",
            isDark ? "Switch to light mode" : "Switch to dark mode"
        );

        if (themeMeta) {
            themeMeta.setAttribute(
                "content",
                isDark ? "#15191D" : "#E9E7E1"
            );
        }
    }

    function setTheme(theme) {
        if (theme !== "dark" && theme !== "light") return;

        root.dataset.theme = theme;

        try {
            localStorage.setItem("automagika-theme", theme);
        } catch (error) {
            console.warn("Theme preference could not be saved.", error);
        }

        updateThemeInterface(theme);
    }

    // Initialize the interface using the theme set in index.html.
    updateThemeInterface(getCurrentTheme());

    if (themeToggle) {
        themeToggle.addEventListener("click", () => {
            const nextTheme =
                getCurrentTheme() === "dark" ? "light" : "dark";

            setTheme(nextTheme);
        });
    }


    /* -------------------------
       02. SYSTEM THEME SUPPORT
    ------------------------- */

    const systemTheme = window.matchMedia(
        "(prefers-color-scheme: light)"
    );

    systemTheme.addEventListener("change", (event) => {

        let savedTheme = null;

        try {
            savedTheme = localStorage.getItem("automagika-theme");
        } catch (error) {
            savedTheme = null;
        }

        // Only follow the device when the visitor has not
        // explicitly chosen a theme.
        if (!savedTheme) {
            setTheme(event.matches ? "light" : "dark");
        }

    });


    /* -------------------------
       03. MOBILE NAVIGATION
    ------------------------- */

    const menuToggle = document.getElementById("menuToggle");
    const mainNav = document.getElementById("mainNav");

    function closeMenu() {
        if (!menuToggle || !mainNav) return;

        mainNav.classList.remove("open");

        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.setAttribute("aria-label", "Open navigation");
    }

    function openMenu() {
        if (!menuToggle || !mainNav) return;

        mainNav.classList.add("open");

        menuToggle.setAttribute("aria-expanded", "true");
        menuToggle.setAttribute("aria-label", "Close navigation");
    }

    if (menuToggle && mainNav) {

        menuToggle.addEventListener("click", () => {
            const isOpen = mainNav.classList.contains("open");

            if (isOpen) {
                closeMenu();
            } else {
                openMenu();
            }
        });

        // Close the menu after navigating to a section.
        mainNav.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", closeMenu);
        });

        // Close when clicking outside the menu.
        document.addEventListener("click", (event) => {
            const clickedInsideNav = mainNav.contains(event.target);
            const clickedToggle = menuToggle.contains(event.target);

            if (!clickedInsideNav && !clickedToggle) {
                closeMenu();
            }
        });

        // Close with Escape.
        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                closeMenu();
            }
        });

        // Close if the screen becomes desktop-sized.
        window.addEventListener("resize", () => {
            if (window.innerWidth > 1050) {
                closeMenu();
            }
        });

    }


    /* -------------------------
       04. FOOTER YEAR
    ------------------------- */

    const currentYear = document.getElementById("currentYear");

    if (currentYear) {
        currentYear.textContent = new Date().getFullYear();
    }


    /* -------------------------
       05. SCROLL REVEAL
    ------------------------- */

    const revealElements = document.querySelectorAll(
        ".section-label, .about-layout, .capability, " +
        ".featured-project, .project-card, .research-item, " +
        ".milestone, .contact-panel"
    );

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    if ("IntersectionObserver" in window && !reducedMotion) {

        const revealObserver = new IntersectionObserver(
            (entries, observer) => {

                entries.forEach((entry) => {

                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        observer.unobserve(entry.target);
                    }

                });

            },
            {
                threshold: 0.12,
                rootMargin: "0px 0px -35px 0px"
            }
        );

        revealElements.forEach((element) => {
            element.classList.add("reveal");
            revealObserver.observe(element);
        });

    } else {

        revealElements.forEach((element) => {
            element.classList.add("is-visible");
        });

    }


    /* -------------------------
       06. INITIALIZATION
    ------------------------- */

    document.body.classList.add("site-ready");

    console.info(
        "AUTOMAGIKA 2.0 — SYSTEM INITIALIZED"
    );

});


/* =========================================================
   07. NORTHSTAR — CHRISTMAS 2026 SEASONAL UI
   Kept separate from the core interactions above.
   ========================================================= */
document.addEventListener("DOMContentLoaded", () => {
    document.documentElement.dataset.season = "christmas";

    const header = document.querySelector(".site-header");
    if (header && !document.querySelector(".christmas-ribbon")) {
        const ribbon = document.createElement("div");
        ribbon.className = "christmas-ribbon";
        ribbon.innerHTML = '<span class="ribbon-star" aria-hidden="true">✦</span><span>MERRY CHRISTMAS <span aria-hidden="true">·</span> HAPPY NEW YEAR 2027</span><span class="ribbon-star" aria-hidden="true">✦</span><a href="#engineering">EXPLORE THE WORK</a>';
        header.parentNode.insertBefore(ribbon, header);
    }

    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
        !document.querySelector(".christmas-snow")) {
        const snow = document.createElement("div");
        snow.className = "christmas-snow";
        snow.setAttribute("aria-hidden", "true");
        document.body.appendChild(snow);
    }
});
