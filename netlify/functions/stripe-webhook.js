const Stripe = require('stripe')
const { createClient } = require('@supabase/supabase-js')

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

exports.handler = async (event) => {
  const sig = event.headers['stripe-signature'] || event.headers['Stripe-Signature']
  let body = event.body

  if (!sig) {
    console.error('[stripe-webhook] missing signature header')
    return { statusCode: 400, body: 'Missing Stripe-Signature header' }
  }

  // Netlify can send base64-encoded bodies
  if (event.isBase64Encoded) {
    body = Buffer.from(body, 'base64').toString('utf8')
  }

  let stripeEvent
  try {
    stripeEvent = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    )
  } catch (err) {
    console.error('[stripe-webhook] signature verification failed', err.message)
    return { statusCode: 400, body: 'Webhook Error' }
  }

  const type = stripeEvent.type

  const addPro = async (supabaseUserId) => {
    if (!supabaseUserId) return
    const { error } = await supabase
      .from('section_allowlist')
      .upsert(
        { user_id: supabaseUserId, section: 'pro' },
        { onConflict: 'user_id,section' }
      )
    if (error) console.error('[stripe-webhook] addPro error', error)
  }

  const removePro = async (supabaseUserId) => {
    if (!supabaseUserId) return
    const { error } = await supabase
      .from('section_allowlist')
      .delete()
      .eq('user_id', supabaseUserId)
      .eq('section', 'pro')
    if (error) console.error('[stripe-webhook] removePro error', error)
  }

  try {
    if (type === 'checkout.session.completed') {
      const session = stripeEvent.data.object
      const supabaseUserId = session.metadata?.supabase_user_id
      await addPro(supabaseUserId)
    }

    if (type === 'customer.subscription.deleted') {
      const sub = stripeEvent.data.object
      const supabaseUserId = sub.metadata?.supabase_user_id
      await removePro(supabaseUserId)
    }

    return { statusCode: 200, body: 'ok' }
  } catch (err) {
    console.error('[stripe-webhook] handler error', err)
    return { statusCode: 500, body: 'Webhook handler error' }
  }
}

