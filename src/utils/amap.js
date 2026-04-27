const AMAP_KEY = import.meta.env.VITE_AMAP_KEY
const AMAP_SECURITY_CODE = import.meta.env.VITE_AMAP_SECURITY_CODE || ''

let amapInstance = null
let AMapLib = null

export async function loadAMap() {
  if (amapInstance) return amapInstance

  if (AMAP_SECURITY_CODE) {
    window._AMapSecurityConfig = {
      securityJsCode: AMAP_SECURITY_CODE,
    }
  }

  const AMapLoader = await import('@amap/amap-jsapi-loader')

  AMapLib = await AMapLoader.default.load({
    key: AMAP_KEY,
    version: '2.0',
    plugins: [
      'AMap.Geocoder',
      'AMap.InfoWindow',
      'AMap.ToolBar',
      'AMap.Scale',
      'AMap.MapType',
    ],
  })

  return AMapLib
}

export async function geocodeAddress(address) {
  const AMap = await loadAMap()
  return new Promise((resolve, reject) => {
    const geocoder = new AMap.Geocoder({
      city: '全国',
    })
    geocoder.getLocation(address, (status, result) => {
      if (status === 'complete' && result.geocodes.length > 0) {
        const { lng, lat } = result.geocodes[0].location
        resolve({ lng, lat, formattedAddress: result.geocodes[0].formattedAddress })
      } else {
        reject(new Error('地址解析失败，请检查地址是否正确'))
      }
    })
  })
}

export async function reverseGeocode(lng, lat) {
  const AMap = await loadAMap()
  return new Promise((resolve, reject) => {
    const geocoder = new AMap.Geocoder({
      city: '全国',
    })
    geocoder.getAddress([lng, lat], (status, result) => {
      if (status === 'complete' && result.regeocode) {
        resolve(result.regeocode.formattedAddress)
      } else {
        reject(new Error('逆地理编码失败'))
      }
    })
  })
}
