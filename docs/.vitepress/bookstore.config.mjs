// Bookstore wiring for the /buy page.
//
// Two modes, tried in order by BuyBook.vue:
//   1. checkoutFunctionUrl — the deployed Supabase edge function
//      (supabase/functions/create-checkout). Prices are resolved in
//      Stripe by lookup_key, so formats never carry raw price ids.
//   2. paymentLink — a Stripe Payment Link URL per format (zero
//      backend; create them in the Stripe dashboard).
// If neither is set for a format, its button renders "Available soon".
//
// lookup_key values must match the lookup keys on the Stripe prices.
export const bookstore = {
  // New GWH Supabase project (ref uvowutguzlnpcnlnpksb). Live once the
  // create-checkout edge function is deployed + Stripe secrets are set.
  checkoutFunctionUrl: 'https://uvowutguzlnpcnlnpksb.supabase.co/functions/v1/create-checkout',

  formats: [
    {
      key: 'hardcover',
      name: 'Hardcover',
      price: '$29.95',
      note: 'Signed by the author. Ships within the US.',
      lookup_key: 'gwh_hardcover',
      paymentLink: '',
    },
    {
      key: 'paperback',
      name: 'Paperback',
      price: '$19.95',
      note: 'Ships within the US.',
      lookup_key: 'gwh_paperback',
      paymentLink: '',
    },
    {
      key: 'ebook',
      name: 'eBook',
      price: '$9.99',
      note: 'EPUB + PDF, delivered by email.',
      lookup_key: 'gwh_ebook',
      paymentLink: '',
    },
  ],

  // Where else the book is sold — rendered as outbound links.
  alsoAvailable: [
    // { name: 'Amazon', url: 'https://amazon.com/...' },
    // { name: 'Barnes & Noble', url: 'https://...' },
  ],
}
