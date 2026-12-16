// Pages behind the login are drawn by the app, so the start page must not flash up first.
if (location.hash.length > 1) document.documentElement.classList.add('wait');
