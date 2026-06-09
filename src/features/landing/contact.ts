/** The contact channel, with the message pre-filled. The product name is
    interpolated rather than written in, so a tenant's prospect ends up asking
    about the tenant's product. `encodeURIComponent` also covers brand names
    with spaces or accents, which the hand-escaped %20s did not. */
export function contactLink(text: string) {
  return `https://t.me/gingerale0x?text=${encodeURIComponent(text)}`;
}
