// Landing page: if the student is already logged in, show a shortcut to the dashboard.
if (Session.token) {
  $('#publicNav').innerHTML = '<a class="btn" href="/dashboard">Go to my dashboard</a>';
}