import {ref} from 'vue'
import {ElMessage} from 'element-plus'
export const csrf = ref('')
export async function api(path:string,method='GET',body?:unknown) {
  const response = await fetch('/api/v1'+path,{
    method,headers:{'Content-Type':'application/json','X-CSRF-Token':csrf.value,'Idempotency-Key':crypto.randomUUID()},
    body:body===undefined?undefined:JSON.stringify(body)
  })
  const data = await response.json().catch(()=>null)
  if (!response.ok) {
    const error = new Error(data?.message || `请求失败 ${response.status}`)
    if(path!=='/me') ElMessage.error(error.message)
    throw error
  }
  if(data?.csrfToken) csrf.value=data.csrfToken
  if(path==='/auth/logout') csrf.value=''
  return data
}
