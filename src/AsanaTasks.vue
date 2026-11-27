<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { AppConfig } from "./config";
import {
  loadAsanaTaskDescription,
  loadAsanaTasks,
  parseAsanaDescription,
  type AsanaTask,
  type AsanaLoadProgress,
} from "./asana";

const TOKEN_KEY = "branch-generator:asana-pat";
const emit = defineEmits<{
  select: [task: AsanaTask];
  description: [html: string];
}>();
const draftToken = ref("");
const profileName = ref("");
const tasks = ref<AsanaTask[]>([]);
const selectedGid = ref("");
const loading = ref(false);
const loadProgress = ref<AsanaLoadProgress>();
const error = ref("");
const descriptionError = ref("");
const hasSavedToken = ref(false);
const storageError = ref("");
let token = "";
let request: AbortController | undefined;

async function fetchTasks() {
  const candidate = token || draftToken.value.trim();
  if (!candidate || request) return;
  const controller = new AbortController();
  request = controller;
  loading.value = true;
  loadProgress.value = undefined;
  error.value = "";
  try {
    const result = await loadAsanaTasks(candidate, fetch, controller.signal, {
      projectGid: AppConfig.asanaGid,
      onProgress: (progress) => {
        if (request === controller && !controller.signal.aborted)
          loadProgress.value = progress;
      },
    });
    if (controller.signal.aborted) return;
    token = candidate;
    try {
      localStorage.setItem(TOKEN_KEY, token);
      hasSavedToken.value = true;
      storageError.value = "";
    } catch {
      storageError.value =
        "A böngésző nem engedte menteni a tokent. Újratöltés után újra meg kell adnod.";
    }
    draftToken.value = "";
    profileName.value = result.profile.name;
    tasks.value = result.tasks;
    if (!tasks.value.some((task) => task.gid === selectedGid.value))
      selectedGid.value = "";
  } catch (cause) {
    if (!controller.signal.aborted) {
      error.value =
        cause instanceof Error
          ? cause.message
          : "Nem sikerült betölteni az Asana-feladatokat.";
    }
  } finally {
    if (request === controller) {
      request = undefined;
      loading.value = false;
    }
  }
}

function disconnect() {
  request?.abort();
  request = undefined;
  loading.value = false;
  token = "";
  draftToken.value = "";
  profileName.value = "";
  tasks.value = [];
  selectedGid.value = "";
  error.value = "";
  storageError.value = "";
  if (hasSavedToken.value) {
    try {
      localStorage.removeItem(TOKEN_KEY);
      hasSavedToken.value = false;
    } catch {
      storageError.value = "A böngésző nem engedte törölni a mentett tokent.";
    }
  }
}

function selectTask() {
  const task = tasks.value.find((task) => task.gid === selectedGid.value);
  if (task) emit("select", task);
}

watch(selectedGid, async (gid, _, onCleanup) => {
  emit("description", "");
  descriptionError.value = "";
  if (!gid || !token) return;

  const controller = new AbortController();
  onCleanup(() => controller.abort());
  try {
    const text = await loadAsanaTaskDescription(
      token,
      gid,
      fetch,
      controller.signal,
    );
    const html = await parseAsanaDescription(token, text, fetch, controller.signal);
    if (!controller.signal.aborted && gid === selectedGid.value)
      emit("description", html);
  } catch {
    if (!controller.signal.aborted && gid === selectedGid.value) {
      descriptionError.value =
        "Nem sikerült betölteni a kiválasztott feladat leírását.";
    }
  }
});

onMounted(() => {
  try {
    draftToken.value = localStorage.getItem(TOKEN_KEY) ?? "";
    hasSavedToken.value = Boolean(draftToken.value);
  } catch {
    // The connection can still be used when browser storage is disabled.
  }
  if (hasSavedToken.value) void fetchTasks();
});

onBeforeUnmount(() => request?.abort());
</script>

<template>
  <details class="asana-panel">
    <summary>Asana-feladatok <span>(opcionális)</span></summary>
    <div class="asana-content">
      <template v-if="!profileName">
        <label for="asana-pat">Személyes hozzáférési token (PAT)</label>
        <input
          id="asana-pat"
          v-model="draftToken"
          type="password"
          autocomplete="off"
          :disabled="loading"
          aria-describedby="asana-token-help"
          @keydown.enter.prevent="fetchTasks"
        />
        <p id="asana-token-help" class="hint">
          Az app megjegyzi a tokent ebben a böngészőben.
        </p>
        <div class="asana-actions">
          <button
            type="button"
            :disabled="loading || !draftToken.trim()"
            @click="fetchTasks"
          >
            Asana csatlakoztatása
          </button>
          <button v-if="hasSavedToken" type="button" @click="disconnect">
            Mentett token törlése
          </button>
        </div>
      </template>
      <template v-else>
        <p>
          Csatlakozva: <strong>{{ profileName }}</strong>
        </p>
        <template v-if="tasks.length">
          <label for="asana-task">Nyitott feladatok és alfeladatok</label>
          <select
            id="asana-task"
            class="asana-task"
            v-model="selectedGid"
            :disabled="loading"
            @change="selectTask"
          >
            <option value="">Válassz egy feladatot…</option>
            <option v-for="task in tasks" :key="task.gid" :value="task.gid">
              {{ task.isSubtask ? `${task.parentName || "Alfeladat"} · ` : ""
              }}{{ task.name }}
            </option>
          </select>
        </template>
        <p v-else-if="!loading">
          Nincs rád osztott nyitott feladat ebben a projektben.
        </p>
        <div class="asana-actions">
          <button type="button" :disabled="loading" @click="fetchTasks">
            Frissítés
          </button>
          <button type="button" @click="disconnect">Leválasztás</button>
        </div>
      </template>
      <div v-if="loading" class="asana-loading" role="status">
        <template v-if="loadProgress?.phase === 'subtasks'">
          <p>
            Alfeladatok átnézése: {{ loadProgress.completedParents }} /
            {{ loadProgress.totalParents }} feladat feldolgozva.
          </p>
          <progress
            aria-label="Alfeladatok átnézése"
            :value="loadProgress.completedParents"
            :max="loadProgress.totalParents || 1"
          ></progress>
          <p class="hint">
            További alfeladatok megtalálásakor az összesítő szám növekedhet.
          </p>
        </template>
        <template v-else>
          <p v-if="loadProgress?.phase === 'project'">
            Projektfeladatok betöltése… {{ loadProgress.projectTasks }} feladat beolvasva.
          </p>
          <p v-else>Asana-kapcsolat ellenőrzése…</p>
          <progress aria-label="Asana-feladatok betöltése"></progress>
        </template>
      </div>
      <p v-if="error" class="asana-error" role="alert">{{ error }}</p>
      <p v-if="descriptionError" class="asana-error" role="alert">
        {{ descriptionError }}
      </p>
      <p v-if="storageError" class="asana-error" role="alert">
        {{ storageError }}
      </p>
    </div>
  </details>
</template>

<style scoped>
.asana-panel {
  margin-bottom: 25px;
  border: 1px solid #e0e6df;
  border-radius: 7px;
  padding: 12px 14px;
}
summary {
  cursor: pointer;
  color: #28543a;
  font-size: 13px;
  font-weight: 700;
}
summary span {
  color: #55665c;
  font-weight: 400;
}
.asana-content {
  display: grid;
  gap: 8px;
  padding-top: 14px;
  font-size: 13px;
  min-width: 0;
}
.asana-content label {
  font-weight: 700;
}
.asana-content p {
  margin: 0;
}
.asana-content input {
  width: 100%;
  height: 44px;
  border: 1px solid #e0e6df;
  border-radius: 7px;
  padding: 0 12px;
}
.asana-content select {
  appearance: auto;
}
.asana-content button {
  justify-self: start;
  background: #eaf2eb;
  color: #28543a;
  border: 1px solid #c8d9cb;
  border-radius: 7px;
  padding: 8px 12px;
  cursor: pointer;
}
.asana-content button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.asana-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.asana-error {
  color: #8f2e2e;
}
.asana-task {
  text-overflow: ellipsis;
}
.asana-loading {
  display: grid;
  gap: 6px;
}
.asana-loading progress {
  width: 100%;
  accent-color: #28543a;
}
</style>
