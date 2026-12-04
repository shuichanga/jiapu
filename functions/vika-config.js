/*
 * EdgeOne Pages Function：/vika-config
 * 生产环境的维格云设置表格代理（与 vite.config.js 中 buildServeVikaConfig 契约一致）：
 * 前端 GET /vika-config → 服务端按官方 API（Bearer + fieldKey=id）拉取 records → 展平为 {配置键: 值} JSON
 * 环境变量（EdgeOne 控制台配置，token 不进前端产物）：
 *   VIKA_API_TOKEN / VIKA_DATASHEET_ID / VIKA_VIEW_ID
 *   键值对行：VIKA_KEY_FIELD / VIKA_VALUE_FIELD = 键列/值列的字段 ID
 *   宽表（二选一）：VIKA_FIELD_MAP = "配置键=字段ID,..."（逗号分隔）
 */
export async function onRequest(context) {
  const env = context.env || {}
  const token = env.VIKA_API_TOKEN || ''
  const dst = env.VIKA_DATASHEET_ID || ''
  const viewId = env.VIKA_VIEW_ID || ''
  const keyFld = env.VIKA_KEY_FIELD || ''
  const valFld = env.VIKA_VALUE_FIELD || ''
  const fieldMap = {}
  String(env.VIKA_FIELD_MAP || '').split(',').forEach(pair => {
    const i = pair.indexOf('=')
    if (i > 0) fieldMap[pair.slice(0, i).trim()] = pair.slice(i + 1).trim()
  })

  const jsonHeaders = { 'Content-Type': 'application/json; charset=utf-8' }

  if (!token || !dst || (!(keyFld && valFld) && !Object.keys(fieldMap).length)) {
    return new Response(JSON.stringify({
      error: '维格云配置不完整：需要 VIKA_API_TOKEN / VIKA_DATASHEET_ID，以及（VIKA_KEY_FIELD+VIKA_VALUE_FIELD 或 VIKA_FIELD_MAP）'
    }), { status: 500, headers: jsonHeaders })
  }

  let url = `https://api.vika.cn/fusion/v1/datasheets/${dst}/records?fieldKey=id&maxRecords=1000`
  if (viewId) url += `&viewId=${encodeURIComponent(viewId)}`

  try {
    const r = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }
    })
    const body = await r.json().catch(() => ({}))
    if (!r.ok || body?.code !== 200) {
      return new Response(JSON.stringify({ error: `维格云返回 ${r.status}：${body?.message || ''}` }), {
        status: r.status === 200 ? 502 : r.status,
        headers: jsonHeaders
      })
    }
    const records = body?.data?.records || []
    const flat = {}
    records.forEach(rec => {
      const f = rec.fields || {}
      if (keyFld && valFld) {
        const k = f[keyFld]
        if (typeof k === 'string' && k.trim()) flat[k.trim()] = String(f[valFld] ?? '')
      } else {
        Object.keys(fieldMap).forEach(key => {
          const v = f[fieldMap[key]]
          if (v != null) flat[key] = String(v)
        })
      }
    })
    return new Response(JSON.stringify(flat), { headers: jsonHeaders })
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 502, headers: jsonHeaders })
  }
}
