# Sidebar Legal Disclosure — Design

- **Intent:** Reduce secondary-link scanning for students and registrars while keeping all four policy destinations available from the shared sidebar.
- **Approach:** Use one expandable `Legal` row under the existing student `Account` and admin `Setup` groups. It reveals the existing Privacy Policy, Terms of Service, Data Protection, and Cookie Policy links in place. This avoids both four always-visible choices and the extra route/navigation step of a Legal index page.
- **Behavior:** The disclosure starts collapsed unless the current route is one of its four policy pages, in which case it starts expanded so the active link remains visible. It exposes its expanded state accessibly and supports pointer and keyboard activation. When expanded, each existing route retains its own label, icon, active state, and link behavior. Collapsed desktop rail continues to use the existing icon/tooltips behavior.
- **Scope:** Shared sidebar rendering plus student/admin navigation data and focused tests. Preserve the current group labels, policy routes, role-specific main links, badge/status behavior, orange signal rule, and mobile drawer mechanics.
- **Anti-goals:** No new Legal route, no policy-copy changes, no removal or renaming of policy destinations, and no changes to the Transactions badge in this pass.
