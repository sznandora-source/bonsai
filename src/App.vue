<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  branchTypeOptions,
  createBranchName,
  type BranchType,
} from "./branch-name";
import { copyText } from "./copy-text";
import AsanaTasks from "./AsanaTasks.vue";
import type { AsanaTask } from "./asana";

const type = ref<BranchType>("feature");
const taskId = ref("");
const title = ref("");
const asanaDescription = ref("");
const copied = ref(false);
const copyError = ref(false);
const resultElement = ref<HTMLDivElement | null>(null);

const branchName = computed(() =>
  createBranchName(type.value, taskId.value, title.value),
);
watch([type, taskId, title], () => {
  copied.value = false;
  copyError.value = false;
});

function fillFromAsana(task: AsanaTask) {
  taskId.value = task.taskId;
  title.value = task.name;
}

async function copyBranchName() {
  if (!branchName.value) return;
  copied.value = await copyText(branchName.value, navigator, document);
  copyError.value = !copied.value;
  if (copyError.value && resultElement.value) {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(resultElement.value);
    selection?.removeAllRanges();
    selection?.addRange(range);
  }
}
</script>

<template>
  <main class="page">
    <div class="topline">
      <span class="brand-mark">/</span
      ><span>DEV TOOLS <span class="muted">/ 01</span></span>
    </div>

    <section class="shell" aria-labelledby="page-title">
      <div class="intro">
        <div class="eyebrow">
          <span class="eyebrow-line"></span> GIT WORKFLOW
        </div>
        <h1 id="page-title">Branch név<br /><em>pillanatok alatt.</em></h1>
        <p>
          Állítsd össze a következő branch nevét. A címet automatikusan
          megfelelő formátumra alakítjuk.
        </p>
      </div>

      <div class="workspace">
        <form class="form-card" @submit.prevent="copyBranchName">
          <div class="card-heading">
            <span class="step">01 / ADATOK</span><span class="card-dot"></span>
          </div>

          <AsanaTasks
            @select="fillFromAsana"
            @description="asanaDescription = $event"
          />

          <div class="field">
            <label for="branch-type">Task type</label>
            <div class="type-options" role="group" aria-label="Task type">
              <label
                v-for="option in branchTypeOptions"
                :key="option"
                class="type-option"
                :class="{ selected: type === option }"
              >
                <input
                  v-model="type"
                  type="radio"
                  name="branch-type"
                  :value="option"
                />
                {{ option }}
              </label>
            </div>
          </div>

          <div class="field">
            <label for="task-id">Feladatazonosító</label>
            <input
              id="task-id"
              v-model="taskId"
              type="text"
              placeholder="pl. MED-131"
              autocomplete="off"
            />
            <span class="hint">Betűket, számokat és kötőjeleket használj.</span>
          </div>

          <div class="field">
            <label for="task-title">Feladat címe</label>
            <input
              id="task-title"
              v-model="title"
              type="text"
              placeholder="pl. Hibás leírások javítása"
              autocomplete="off"
            />
            <span class="hint"
              >Ékezetek és speciális karakterek automatikusan eltávolítva.</span
            >
          </div>
        </form>

        <section class="output-card" aria-labelledby="output-title">
          <div class="card-heading">
            <span class="step">02 / EREDMÉNY</span
            ><span class="live"><span></span> ÉLŐ ELŐNÉZET</span>
          </div>
          <div class="output-main">
            <div class="output-icon">↗</div>
            <h2 id="output-title">A branch neved</h2>
            <p>Használatra kész, amint kitöltötted az adatokat.</p>
            <div
              ref="resultElement"
              class="result"
              aria-live="polite"
              :class="{ placeholder: !branchName }"
            >
              {{ branchName || "feature/MED-131-hibas-leirasok-javitasa" }}
            </div>
            <button
              class="copy-button"
              type="button"
              :disabled="!branchName"
              @click="copyBranchName"
            >
              <span>{{ copied ? "Másolva!" : "Branch név másolása" }}</span
              ><span aria-hidden="true">{{ copied ? "✓" : "↗" }}</span>
            </button>
            <p v-if="copyError" class="copy-error" role="alert">
              A böngésző nem engedte a másolást. A név ki van jelölve; másold ki
              a billentyűzettel (⌘C / Ctrl+C).
            </p>
            <section
              v-if="asanaDescription"
              class="task-description"
              aria-labelledby="asana-description-title"
            >
              <h3 id="asana-description-title">Asana-feladat leírása</h3>
              <div class="description-content" v-html="asanaDescription"></div>
            </section>
          </div>
          <div class="output-foot">
            <span>FORMÁTUM</span><code>type/task-id-title</code>
          </div>
        </section>
      </div>
    </section>
    <footer>
      BRANCH NAME GENERATOR <span>·</span> Egyszerűbb fejlesztői munkafolyamat.
    </footer>
  </main>
</template>

<style scoped>
.task-description {
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid #41644d;
}

.task-description h3 {
  margin: 0 0 8px;
  font-size: 14px;
}

.task-description p {
  margin: 0;
  color: #d5e3d5;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.description-content {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-weight: 300;
}
.description-content :deep(img) {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 12px 0;
}
.description-content :deep(a) {
  color: inherit;
}
</style>
