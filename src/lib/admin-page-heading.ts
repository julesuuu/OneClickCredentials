export function getVisibleAdminPageHeading(heading: HTMLHeadingElement | null) {
  if (!heading?.isConnected || heading.getClientRects().length > 0) {
    return heading;
  }

  return document.getElementById("admin-header-title");
}
