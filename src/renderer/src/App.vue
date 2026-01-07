<template>
  <div class="home">
    <div v-show="hasInit" style="display: flex; align-items: center; padding: 10px; background-color: #eee;">
      <div style="width: 200px;">
        <v-text-field
          label="HTTP 服务端口"
          v-model="serverConfig.httpPort"
          prepend-inner-icon="mdi-map-marker"
          density="compact"
          :disabled="isServerRunning"
          hide-details
          variant="outlined"
        ></v-text-field>
      </div>

      <v-btn @click="toggleServer" :loading="serverLoading" :color="isServerRunning ? 'red' : 'success'" style="margin-left: 10px;">
        {{ isServerRunning ? '停止服务' : '启动服务' }}
      </v-btn>
    </div>
    <div v-show="!hasInit">
      <span>服务加载中...确保网页至少正常加载成功一次</span>
    </div>


    <div style="display: flex;align-items: center;justify-content: flex-end;margin-bottom: 5px;width: 85%;">

      <v-btn @click="reload" color="primary"> 
        刷新页面
      </v-btn>
    </div>

    <webview  width="100%" height="100%" src="https://x.com/elonmusk" :useragent="useragent" id="wbv" webpreferences="webSecurity=false"  ></webview>

  </div>
</template>

<script setup lang="ts">
import { WebviewTag } from 'electron';
import { ref, reactive,onMounted } from 'vue';
const useragent = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1 Edg/141.0.0.0"
const hasInit  = ref(false)

const serverConfig = reactive({
  httpPort: 7700
});

const serverLoading = ref(false);
const isServerRunning = ref(false);

async function startHttpServer() {
  try {
    serverLoading.value = true;
    await window.api.startServer(serverConfig.httpPort);
    isServerRunning.value = true;
  } catch (error) {
    console.error('Failed to start server:', error);
  } finally {
    serverLoading.value = false;
  }
}

function stopServices() {
  window.api.stopServer();
  isServerRunning.value = false;
}

// 切换服务器状态
const toggleServer = async () => {
  if (isServerRunning.value) {
    stopServices();
  } else {
    await startHttpServer();
  }
};
onMounted(() => {
  window.api.loadSuccess(() => {
    hasInit.value = true
    startHttpServer()
  })
  const wbv = document.querySelector('#wbv') ;

  setInterval(() => {
    reload()
    
  }, 10000);
  wbv.addEventListener('dom-ready', () => {
    setTimeout(() => {
      wbv.executeJavaScript(`document.querySelector('a[href="/login"]').click()`)
     
    }, 1000);
  });
})
function reload(){
  const wbv = document.querySelector('#wbv') as WebviewTag ;
  window.api.clearData()

  wbv.loadURL('https://x.com/elonmusk', {
    
  })
}
</script>

<style >
.home {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100vw;
  height: 100vh;
  background-color: rgb(238, 238, 238);
}
body,#app{
  margin: 0;
  padding: 0;
  overflow: hidden;
  
}
</style>
