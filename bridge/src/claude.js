/** Claude API (Anthropic Messages API) bilan matnni amallarga aylantirish. */

const VERSION = '2023-06-01';

export async function generateJson(cfg, { system, user, schema, model, temperature = 0 }) {
  const url = `https://${cfg.claudeHost || 'api.anthropic.com'}/v1/messages`;
  const tool = {
    name: 'life_desk_ops',
    description: 'Foydalanuvchi gapidan chiqqan Life Planner amallarini qaytarish.',
    input_schema: schema
  };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 120_000);
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': cfg.claudeKey,
        'anthropic-version': VERSION
      },
      body: JSON.stringify({
        model: model || cfg.claudeModel,
        max_tokens: 4096,
        temperature,
        ...(system ? { system } : {}),
        tools: [tool],
        tool_choice: { type: 'tool', name: tool.name },
        messages: [{ role: 'user', content: user }]
      }),
      signal: ctrl.signal
    });
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'Claude javob bermadi (vaqt tugadi).' : `Claude bilan aloqa uzildi: ${e.message}`);
  } finally { clearTimeout(timer); }

  const txt = await res.text();
  if (!res.ok) {
    let msg = txt.slice(0, 400);
    try { msg = JSON.parse(txt).error?.message || msg; } catch {}
    throw new Error(`Claude xatosi (${res.status}): ${msg}`);
  }
  const data = JSON.parse(txt);
  const use = (data.content || []).find(b => b.type === 'tool_use');
  if (!use) throw new Error('Claude kutilgan javobni qaytarmadi.');
  return use.input;
}
