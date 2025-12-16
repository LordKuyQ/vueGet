<template>
  <div class="winget-command-generator">
    <h2>Генератор команд winget</h2>

    <div class="command-controls">
      <label>
        <input
          v-model="installType"
          type="radio"
          value="install"
          @change="updateCommand"
        >
        Установка
      </label>
      <label>
        <input
          v-model="installType"
          type="radio"
          value="upgrade"
          @change="updateCommand"
        >
        Обновление
      </label>
      <label>
        <input
          v-model="installType"
          type="radio"
          value="uninstall"
          @change="updateCommand"
        >
        Удаление
      </label>
    </div>

    <div class="command-options" v-if="installType !== 'upgrade'">
      <label>
        <input
          v-model="silentInstall"
          type="checkbox"
          @change="updateCommand"
        >
        Тихая установка (--silent)
      </label>
      <label v-if="installType === 'install'">
        <input
          v-model="acceptPackageAgreements"
          type="checkbox"
          @change="updateCommand"
        >
        Принять лицензионные соглашения (--accept-package-agreements)
      </label>
    </div>

    <div class="command-output">
      <h3>Сгенерированная команда:</h3>
      <div class="command-wrapper">
        <pre>{{ command }}</pre>
        <button
          @click="copyToClipboard"
          class="btn-copy"
          :class="{ 'copied': copySuccess }"
        >
          {{ copySuccess ? 'Скопировано!' : 'Копировать команду' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue';

const props = defineProps({
  packageIds: {
    type: Array,
    default: () => []
  }
});

const installType = ref('install');
const silentInstall = ref(true);
const acceptPackageAgreements = ref(true);
const command = ref('');
const copySuccess = ref(false);

const generateCommand = () => {
  if (props.packageIds.length === 0) {
    return '# Добавьте пакеты в корзину для генерации команды';
  }

  let cmd = '';

  switch (installType.value) {
    case 'install':
      cmd = props.packageIds
        .map(pkgId => {
          let installCmd = `winget install --id ${pkgId}`;
          if (silentInstall.value) {
            installCmd += ' --silent';
          }
          if (acceptPackageAgreements.value) {
            installCmd += ' --accept-package-agreements';
          }
          return installCmd;
        })
        .join(' && ');
      break;
    case 'upgrade':
      if (props.packageIds.length === 1) {
        cmd = `winget upgrade --id ${props.packageIds[0]}`;
      } else {
        cmd = `winget upgrade --id ${props.packageIds.join(' ')}`;
      }
      break;
    case 'uninstall':
      if (props.packageIds.length === 1) {
        cmd = `winget uninstall --id ${props.packageIds[0]}`;
      } else {
        cmd = `winget uninstall --id ${props.packageIds.join(' ')}`;
      }
      break;
  }

  if (installType.value === 'upgrade' && props.packageIds.length === 0) {
    cmd = 'winget upgrade --all';
  }

  return cmd;
};

const updateCommand = () => {
  command.value = generateCommand();
};

const copyToClipboard = () => {
  navigator.clipboard.writeText(command.value)
    .then(() => {
      copySuccess.value = true;
      setTimeout(() => {
        copySuccess.value = false;
      }, 2000);
    })
    .catch(err => {
      console.error('Ошибка при копировании в буфер обмена:', err);
    });
};

watch(() => props.packageIds, () => {
  updateCommand();
}, { immediate: true });

watch([installType, silentInstall, acceptPackageAgreements], () => {
  updateCommand();
});
</script>

<style scoped>
.winget-command-generator {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;
  background-color: #f8f9fa;
  border-radius: 8px;
}

.command-controls {
  display: flex;
  gap: 20px;
  margin-bottom: 15px;
}

.command-controls label {
  display: flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
}

.command-options {
  margin-bottom: 20px;
}

.command-options label {
  display: flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  margin-right: 15px;
}

.command-output {
  margin-top: 20px;
}

.command-wrapper {
  position: relative;
  background-color: #000;
  color: #fff;
  padding: 15px;
  border-radius: 4px;
  font-family: monospace;
  white-space: pre-wrap;
  word-break: break-all;
}

.command-wrapper pre {
  margin: 0;
  padding-right: 120px;  /* Делаем отступ для кнопки */
}

.btn-copy {
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 5px 10px;
  background-color: #007bff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.btn-copy:hover {
  background-color: #0056b3;
}

.btn-copy.copied {
  background-color: #28a745;
}

@media (max-width: 768px) {
  .command-controls {
    flex-direction: column;
    gap: 10px;
  }

  .command-options {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .command-wrapper {
    padding-right: 10px;
  }

  .command-wrapper pre {
    padding-right: 0;
  }

  .btn-copy {
    position: static;
    margin-top: 10px;
    align-self: flex-end;
  }
}
</style>