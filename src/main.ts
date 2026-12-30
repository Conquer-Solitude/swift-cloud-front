/**
 * 应用启动入口：创建 Vue 实例，注册 Element Plus（中文语言包）并挂载到 #app，同时引入全局样式。
 */
import {createApp} from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import './styles/global.css'
import App from './App.vue'
createApp(App).use(ElementPlus,{locale:zhCn}).mount('#app')
