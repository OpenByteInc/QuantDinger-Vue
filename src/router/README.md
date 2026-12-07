# Routing and navigation

Route definitions live in [router.config.js](../config/router.config.js).
[index.js](index.js) initializes hash-mode Vue Router with public routes;
[generator-routers.js](generator-routers.js) filters authenticated routes.
The [navigation guard](../permission.js) loads user information and installs
routes through [the Vuex route module](../store/modules/async-router.js).

## Adding a page

- Add a unique route name and path to the appropriate public or authenticated
  route list. Lazy-load the view with a dynamic import.
- Use an existing locale key for `meta.title`, or add it to the locale bundles.
- Set `meta.keepAlive` deliberately; cached views must release subscriptions
  and polling when deactivated.
- Use `hidden` for routes that should not appear in the menu.
- Use `meta.capability` for deployment feature switches.
- Mark administrator pages with `meta.permission: ['admin']`.

Client-side role filtering controls navigation only. Browser storage and route
metadata are not authorization boundaries: every protected backend endpoint
must independently verify the authenticated user, role and resource ownership.

Run the navigation, feature-visibility and lifecycle tests in `tests/unit/`
when changing routes. Verify direct URLs, login/logout, administrator versus
regular-user menus, and disabled deployment features.
