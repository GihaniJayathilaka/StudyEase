// Landing page: if the student is already logged in, show a shortcut to the dashboard.
if (Session.isValid) {
  $('#publicNav').innerHTML = '<a class="btn" href="/dashboard">Go to my dashboard</a>';
}

// YouTube videos: show a thumbnail first and only load the player when the student presses play.
// This keeps the page fast and avoids loading YouTube until it is needed.
$$('[data-video]').forEach((button) => {
  button.addEventListener('click', () => {
    const id = button.dataset.video;
    const frame = document.createElement('iframe');
    frame.className = 'video-frame';
    frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
    frame.title = button.dataset.title || 'YouTube video';
    frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    frame.allowFullscreen = true;
    // YouTube needs to know which site embeds the video; the server's default policy hides it.
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    button.replaceWith(frame);
    frame.focus();
  });
});
