/* Current-save management; no parallel classroom/teacher roster is edited here. */
(function installSaveWorkspace(root) {
  "use strict";
  const E = GodpowerUIModel.escapeHtml;
  let mounted = null,
    lastRoster = "",
    saveId = "",
    avatarTarget = null,
    batchContext = null,
    dirty = false;
  const urls = new Map();
  const SaveTransferProgress = (() => {
    let activeCount = 0,
      paused = false,
      modal = null;
    const blockKeys = (event) => {
      if (activeCount <= 0 || paused) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    const ensureModal = () => {
      if (modal?.isConnected) return modal;
      modal = document.createElement("dialog");
      modal.id = "gpSaveTransferModal";
      modal.className = "ui-transfer-dialog";
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "gpTransferTitle");
      modal.innerHTML =
        '<div class="ui-transfer-surface"><div class="ui-transfer-head"><span class="ui-transfer-badge" data-transfer-badge aria-hidden="true"></span><div class="ui-transfer-heading"><h3 id="gpTransferTitle">正在处理数据</h3><p class="ui-transfer-lock-note">导入导出进行中 · 已锁定其他页面操作以保护课堂数据</p></div><strong class="ui-transfer-percent" data-transfer-percent>0%</strong></div><div class="ui-transfer-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="ui-transfer-fill"></div></div><div class="ui-transfer-foot"><span data-transfer-stage>正在准备…</span><span data-transfer-detail></span></div></div>';
      modal.addEventListener("cancel", (event) => {
        if (activeCount > 0 && !paused) event.preventDefault();
      });
      document.body.append(modal);
      return modal;
    };
    const show = () => {
      const el = ensureModal();
      document.body.dataset.transferLock = "true";
      document.addEventListener("keydown", blockKeys, true);
      if (!el.open) {
        if (typeof el.showModal === "function") el.showModal();
        else el.setAttribute("open", "");
      }
      return el;
    };
    const hide = (releaseLock) => {
      if (modal?.open) {
        if (typeof modal.close === "function") modal.close();
        else modal.removeAttribute("open");
      }
      if (releaseLock) {
        delete document.body.dataset.transferLock;
        document.removeEventListener("keydown", blockKeys, true);
      }
    };
    const update = ({ percent = 0, stage = "", detail = "" } = {}) => {
      const el = ensureModal();
      const clamped = Math.max(
        0,
        Math.min(100, Math.round(Number(percent) || 0)),
      );
      el.querySelector("[data-transfer-percent]").textContent = `${clamped}%`;
      const track = el.querySelector(".ui-transfer-track");
      track.setAttribute("aria-valuenow", String(clamped));
      el.querySelector(".ui-transfer-fill").style.width = `${clamped}%`;
      if (stage) el.querySelector("[data-transfer-stage]").textContent = stage;
      el.querySelector("[data-transfer-detail]").textContent = detail || "";
    };
    const tick = () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => setTimeout(resolve, 0)),
      );
    return Object.freeze({
      isActive: () => activeCount > 0 && !paused,
      async run(
        {
          title = "正在处理存档数据",
          badge = "swap_horiz",
          initialStage = "正在准备…",
        } = {},
        task,
      ) {
        if (activeCount > 0)
          throw Error("当前有导入或导出任务正在进行，请稍候");
        activeCount++;
        paused = false;
        const el = show();
        el.querySelector("#gpTransferTitle").textContent = title;
        const badgeEl = el.querySelector("[data-transfer-badge]");
        badgeEl.innerHTML =
          badge &&
          typeof GodpowerTheme !== "undefined" &&
          typeof GodpowerTheme.icon === "function"
            ? GodpowerTheme.icon(badge)
            : E(badge || "");
        update({ percent: 5, stage: initialStage, detail: "" });
        await tick();
        const controller = {
          update,
          tick,
          async pause() {
            paused = true;
            hide(true);
            await tick();
          },
          async resume(stateUpdate) {
            paused = false;
            show();
            if (stateUpdate) update(stateUpdate);
            await tick();
          },
          async finish(stageText = "处理完成") {
            update({ percent: 100, stage: stageText, detail: "" });
            await new Promise((resolve) => setTimeout(resolve, 160));
          },
        };
        try {
          return await task(controller);
        } finally {
          activeCount = Math.max(0, activeCount - 1);
          paused = false;
          hide(true);
        }
      },
    });
  })();
  root.SaveTransferProgress = SaveTransferProgress;
  function message(text) {
    if (mounted)
      mounted.querySelector("[data-save-message]").textContent = text;
  }
  function revoke() {
    for (const url of urls.values()) URL.revokeObjectURL(url);
    urls.clear();
  }
  const download = GodpowerTheme.downloadJson;
  async function thumbnails() {
    const id = saveId;
    for (const image of mounted.querySelectorAll("img[data-asset]")) {
      const assetId = image.dataset.asset;
      try {
        if (!urls.has(assetId)) {
          const asset = await SaveManager.repository().getAsset(assetId);
          if (id !== saveId) return;
          if (!asset?.raw) continue;
          urls.set(assetId, URL.createObjectURL(asset.raw));
        }
        image.src = urls.get(assetId);
      } catch (error) {
        image.alt = "头像暂不可用";
        console.warn("读取可选头像失败", error.message);
      }
    }
  }
  function mdIcon(name, fallback = "") {
    return typeof GodpowerTheme !== "undefined" &&
      typeof GodpowerTheme.icon === "function"
      ? GodpowerTheme.icon(name)
      : fallback;
  }
  function avatar(row, type) {
    const id = type === "student" ? row.studentUid : row.groupUid;
    return `<button type="button" class="save-avatar-button" data-avatar-type="${type}" data-avatar-id="${E(id)}" aria-label="为${E(row.displayName || row.name)}设置头像">${row.avatarResourceId ? `<img data-asset="${E(row.avatarResourceId)}" alt="头像">` : `<span class="save-avatar-placeholder">${mdIcon("add", "＋")}<span>头像</span></span>`}</button>`;
  }
  function isVisible() {
    if (!mounted) return false;
    if (typeof currentView === "string" && currentView !== "settings")
      return false;
    const panel = mounted.closest("[data-category-panel]");
    if (panel && panel.hidden) return false;
    return true;
  }
  function flush() {
    if (!mounted || !isVisible()) return;
    if (dirty || !lastRoster) return render();
  }
  async function render() {
    if (!mounted) return;
    if (!isVisible()) {
      dirty = true;
      return;
    }
    dirty = false;
    const doc = SaveManager.rosterView();
    const status = SaveManager.status();
    mounted.querySelector("[data-save-state]").textContent = doc
      ? `${doc.name} · 修订 ${doc.revision} · ${status.phase === "saving" ? "保存中…" : status.phase === "error" ? "保存失败，保留当前数据" : "本地保存"}`
      : status.error || "正在读取当前存档…";
    mounted.querySelector("[data-save-retry]").hidden = !SaveManager.blocked();
    mounted.querySelector("[data-legacy-roster-status]").textContent =
      status.legacyRosterMessage || "";
    if (!doc) return;
    if (saveId !== doc.saveId) {
      saveId = doc.saveId;
      lastRoster = "";
      mounted.querySelector("[data-member-editor]").hidden = true;
      resetStudentForm();
      resetGroupForm();
      mounted.querySelector("[data-student-search]").value = "";
      mounted.querySelector("[data-group-search]").value = "";
      revoke();
    }
    const signature = doc.saveId + ":" + doc.roster.revision;
    if (signature === lastRoster) return;
    lastRoster = signature;
    const groups = new Map(doc.roster.groups.map((g) => [g.groupUid, g]));
    const assignments = new Map(
      doc.roster.assignments.map((a) => [a.studentUid, a]),
    );
    const memberCounts = new Map();
    for (const a of doc.roster.assignments)
      memberCounts.set(a.groupUid, (memberCounts.get(a.groupUid) || 0) + 1);
    const select = mounted.querySelector("#saveStudentGroup"),
      selectedGroup = select.value;
    select.innerHTML =
      '<option value="">暂不分组</option>' +
      doc.roster.groups
        .map((g) => `<option value="${E(g.groupUid)}">${E(g.name)}</option>`)
        .join("");
    if (groups.has(selectedGroup)) select.value = selectedGroup;
    mounted.querySelector("#saveWorkspaceStudentRows").innerHTML =
      doc.roster.students
        .map((s) => {
          const a = assignments.get(s.studentUid);
          const grp = groups.get(a?.groupUid);
          const grpColor =
            grp && /^#[a-f0-9]{3,8}$/i.test(grp.color || "")
              ? grp.color
              : "#19c8b9";
          return `<tr><td>${avatar(s, "student")}</td><td><span class="save-student-num">${E(s.number || "—")}</span></td><td><b>${E(s.displayName)}</b></td><td>${grp ? `<span class="save-group-chip" style="--save-group-color:${E(grpColor)}"><span class="save-group-dot" aria-hidden="true"></span>${E(grp.name)}</span>` : `<span class="save-group-chip is-empty">未分组</span>`}</td><td><button type="button" class="btn btn-sm" data-edit-student="${E(s.studentUid)}">编辑</button></td></tr>`;
        })
        .join("") ||
      '<tr><td colspan="5">暂无学生，可在上方新增学生，或导入课堂存档。</td></tr>';
    mounted.querySelector("[data-save-students-count]").textContent =
      `学生 ${doc.roster.students.length} 人`;
    mounted.querySelector("[data-save-groups]").innerHTML =
      doc.roster.groups
        .map(
          (g) =>
            `<article class="save-group-row" style="--save-group-color:${E(/^#[a-f0-9]{3,8}$/i.test(g.color || "") ? g.color : "#19c8b9")}">${avatar(g, "group")}<div><b><span class="save-group-dot" aria-hidden="true"></span>${E(g.name)}</b><p>${memberCounts.get(g.groupUid) || 0} 名成员</p></div><button type="button" class="btn btn-sm" data-edit-group="${E(g.groupUid)}">编辑</button><button type="button" class="btn btn-sm" data-members="${E(g.groupUid)}">成员</button></article>`,
        )
        .join("") || "<p>暂无小组，可在上方直接新增。</p>";
    filterRows("student");
    filterRows("group");
    const listed = await SaveManager.repository().list();
    if (listed.ok) {
      mounted.querySelector("[data-save-inactive]").innerHTML =
        '<option value="">选择其他存档</option>' +
        listed.index.entries
          .filter((e) => e.saveId !== doc.saveId)
          .map(
            (e) =>
              `<option value="${E(e.saveId)}" data-revision="${e.revision}">${E(e.name)}</option>`,
          )
          .join("");
      mounted.querySelector("[data-save-trash-list]").innerHTML =
        '<option value="">选择已移除存档</option>' +
        (listed.index.trashedEntries || [])
          .map(
            (e) =>
              `<option value="${E(e.saveId)}" data-revision="${e.revision}">${E(e.name)}</option>`,
          )
          .join("");
    }
    if (listed.ok)
      mounted.querySelector("[data-save-select]").innerHTML =
        listed.index.entries
          .map(
            (e) =>
              `<option value="${E(e.saveId)}" ${e.saveId === doc.saveId ? "selected" : ""}>${E(e.name)}</option>`,
          )
          .join("");
    thumbnails();
  }
  async function assetFromFile(file) {
    if (
      file.size > 12 * 1024 * 1024 ||
      !/^image\/(png|jpeg|webp)$/.test(file.type)
    )
      throw Error("头像需为12MB以内的PNG、JPG或WebP");
    const url = URL.createObjectURL(file);
    let image;
    try {
      image = new Image();
      image.src = url;
      await image.decode();
      if (image.naturalWidth * image.naturalHeight > 40e6)
        throw Error("头像分辨率过大");
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 320;
      const c = canvas.getContext("2d");
      if (!c) throw Error("无法处理图片");
      const scale = Math.max(
          320 / image.naturalWidth,
          320 / image.naturalHeight,
        ),
        w = image.naturalWidth * scale,
        h = image.naturalHeight * scale;
      c.drawImage(image, (320 - w) / 2, (320 - h) / 2, w, h);
      const dataBase64 = canvas.toDataURL("image/webp", 0.86).split(",")[1],
        bytes = Uint8Array.from(atob(dataBase64), (c) => c.charCodeAt(0));
      const sha256 = [
        ...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      ]
        .map((n) => n.toString(16).padStart(2, "0"))
        .join("");
      return {
        resourceId: "asset-" + sha256,
        sha256,
        mimeType: "image/webp",
        dataBase64,
        byteLength: bytes.length,
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function setAvatarFiles(files, target) {
    const before = SaveManager.rosterView(),
      context = SaveManager.context();
    if (!before) throw Error("存档未就绪");
    const expected = target?.context || batchContext;
    if (
      expected &&
      (expected.saveId !== before.saveId ||
        expected.generation !== context.generation)
    )
      throw Error("头像选择窗口属于旧存档，已取消");
    const updates = [],
      assets = [];
    let unmatched = 0;
    for (const file of files) {
      let row = target;
      if (!row) {
        const name = file.name.replace(/\.[^.]+$/, "").trim();
        const matches = before.roster.students.filter(
          (s) => s.displayName === name || SaveRoster.label(s) === name,
        );
        if (matches.length !== 1) {
          unmatched++;
          continue;
        }
        row = { type: "student", id: matches[0].studentUid };
      }
      const asset = await assetFromFile(file);
      assets.push(asset);
      updates.push({ ...row, resourceId: asset.resourceId });
    }
    if (
      SaveManager.rosterView()?.saveId !== before.saveId ||
      SaveManager.context().generation !== context.generation
    )
      throw Error("处理图片时存档已切换，已取消");
    if (!updates.length) {
      message("没有找到唯一匹配的学生；请逐人选择头像。");
      return;
    }
    const result = await SaveManager.edit(
      "更新名单头像",
      (doc) => {
        doc.assetReferences = [
          ...new Set([
            ...doc.assetReferences,
            ...assets.map((a) => a.resourceId),
          ]),
        ];
        for (const row of updates)
          doc = SaveRoster.setAvatar(doc, row.type, row.id, row.resourceId);
        return doc;
      },
      { assets },
    );
    if (!result.ok || !result.persisted)
      throw Error(result.error || "头像未保存");
    message(
      `已保存 ${updates.length} 张头像${unmatched ? `，${unmatched} 张未唯一匹配，未自动填写` : ""}`,
    );
    await render();
  }
  function filterRows(kind) {
    const query = mounted
      .querySelector(`[data-${kind}-search]`)
      .value.trim()
      .toLocaleLowerCase();
    const selector =
      kind === "student"
        ? "#saveWorkspaceStudentRows tr"
        : "[data-save-groups] .save-group-row";
    for (const row of mounted.querySelectorAll(selector))
      row.hidden = !row.textContent.toLocaleLowerCase().includes(query);
  }
  function resetStudentForm() {
    mounted.querySelector("#saveStudentForm").reset();
    delete mounted.querySelector("#saveStudentForm").dataset.editing;
    mounted.querySelector("#saveStudentAdd").textContent = "新增学生";
    mounted.querySelector("[data-student-cancel]").hidden = true;
  }
  function resetGroupForm() {
    mounted.querySelector("#saveGroupForm").reset();
    delete mounted.querySelector("#saveGroupForm").dataset.editing;
    mounted.querySelector("#saveGroupAdd").textContent = "新增小组";
    mounted.querySelector("[data-group-cancel]").hidden = true;
  }
  function editGroup(id) {
    const group = state.groups.find((g) => g.groupUid === id);
    if (!group) return;
    mounted.querySelector("#saveGroupName").value = group.name;
    mounted.querySelector("#saveGroupColor").value = group.color;
    mounted.querySelector("#saveGroupForm").dataset.editing = id;
    mounted.querySelector("#saveGroupAdd").textContent = "保存小组";
    mounted.querySelector("[data-group-cancel]").hidden = false;
    mounted.querySelector("#saveGroupName").focus();
  }
  function editStudent(id) {
    const doc = SaveManager.rosterView(),
      student = doc?.roster.students.find((s) => s.studentUid === id);
    if (!student) return;
    mounted.querySelector("#saveStudentName").value = student.displayName;
    mounted.querySelector("#saveStudentNumber").value = student.number || "";
    mounted.querySelector("#saveStudentGroup").value =
      doc.roster.assignments.find((a) => a.studentUid === id)?.groupUid || "";
    mounted.querySelector("[data-student-cancel]").hidden = false;
    mounted.querySelector("#saveStudentForm").dataset.editing = id;
    mounted.querySelector("#saveStudentAdd").textContent = "保存学生";
    mounted.querySelector("#saveStudentName").focus();
  }
  function openMembers(groupUid) {
    const doc = SaveManager.rosterView(),
      groupsByUid = new Map(
        (doc?.roster.groups || []).map((g) => [g.groupUid, g]),
      ),
      group = groupsByUid.get(groupUid);
    if (!group) return;
    const assignedGroupByStudent = new Map(
      doc.roster.assignments.map((a) => [a.studentUid, a.groupUid]),
    );
    const body = mounted.querySelector("[data-member-options]");
    mounted.querySelector("[data-member-search]").value = "";
    mounted.querySelector("[data-member-title]").textContent =
      group.name + " · 选择成员";
    body.innerHTML =
      doc.roster.students
        .map((s) => {
          const assignedGroupUid = assignedGroupByStudent.get(s.studentUid);
          const other = assignedGroupUid
            ? groupsByUid.get(assignedGroupUid)
            : null;
          return `<label><input type="checkbox" value="${E(s.studentUid)}" ${assignedGroupUid === groupUid ? "checked" : ""}>${s.avatarResourceId ? `<img data-asset="${E(s.avatarResourceId)}" alt="头像">` : ""}<span>${E(SaveRoster.label(s))}</span><small>${E(other && other.groupUid !== groupUid ? "将从" + other.name + "移入" : "")}</small></label>`;
        })
        .join("") || "<p>请先新增学生。</p>";
    const panel = mounted.querySelector("[data-member-editor]");
    panel.hidden = false;
    panel.dataset.groupUid = groupUid;
    panel.dataset.saveId = doc.saveId;
    panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
    thumbnails();
  }
  function mount(parent) {
    if (mounted) return mounted;
    mounted = document.createElement("section");
    mounted.id = "saveWorkspace";
    mounted.className = "save-workspace";
    mounted.innerHTML = `<header class="ui-settings-group"><h4 class="save-section-heading">${mdIcon("archive")}<span>当前存档</span></h4><p data-save-state role="status" class="ui-muted">正在读取…</p><button type="button" class="btn" hidden data-save-retry>重试存档读取</button>
   <div class="save-workspace-toolbar"><select aria-label="切换存档" data-save-select></select><button type="button" class="btn" data-save-import>${mdIcon("upload")}<span>导入新存档</span></button><button type="button" class="btn" data-save-export>${mdIcon("download")}<span>导出完整存档（含头像）</span></button><button type="button" class="btn" data-batch-avatar>${mdIcon("users")}<span>批量添加头像</span></button></div>
   <p class="save-workspace-help">姓名和头像保存在当前存档中。批量头像按文件名唯一匹配姓名；不匹配或重名时不自动猜测。更改后立即保存。</p>
   <p data-legacy-roster-status class="save-workspace-help"></p></header>
   <details class="ui-settings-disclosure"><summary>${mdIcon("tune")}<span>更多存档管理</span></summary><div class="save-workspace-toolbar"><input data-save-name aria-label="存档名称" placeholder="存档名称" maxlength="100"><button type="button" class="btn" data-save-new>${mdIcon("add")}<span>新建空白课堂</span></button><button type="button" class="btn" data-save-copy>复制当前存档</button><button type="button" class="btn" data-save-rename>重命名当前存档</button></div><p>只移除非当前存档；请先切换到其他存档。回收站保留完整文件、头像及来源，恢复前会校验，暂不提供永久删除。</p><div class="save-workspace-toolbar"><select aria-label="选择待移除存档" data-save-inactive></select><button type="button" class="btn btn-danger" data-save-trash>${mdIcon("delete")}<span>移入回收站</span></button><select aria-label="回收站存档" data-save-trash-list></select><button type="button" class="btn" data-save-restore>${mdIcon("undo")}<span>恢复存档</span></button></div></details>
   <p data-save-message role="status"></p>
   <div class="save-roster-columns">
   <section class="ui-settings-group save-roster-section"><header class="save-roster-heading"><span class="save-section-heading">${mdIcon("users")}<h4 data-save-students-count>学生</h4></span><input type="search" data-student-search autocomplete="off" placeholder="搜索学号、姓名或小组" aria-label="搜索学生"></header>
   <form id="saveStudentForm" class="save-roster-form"><label>学号<input id="saveStudentNumber" autocomplete="off" maxlength="30" placeholder="选填"></label><label>姓名<input id="saveStudentName" autocomplete="off" maxlength="200" required placeholder="学生姓名"></label><label>所属小组<select id="saveStudentGroup"><option value="">暂不分组</option></select></label><div class="save-form-actions"><button class="btn btn-primary" type="submit" id="saveStudentAdd">新增学生</button><button type="button" class="btn" data-student-cancel hidden>取消编辑</button></div></form>
   <div class="save-student-scroll"><table class="save-student-table"><thead><tr><th>头像</th><th>学号</th><th>姓名</th><th>小组</th><th>管理</th></tr></thead><tbody id="saveWorkspaceStudentRows"></tbody></table></div></section>
   <section class="ui-settings-group save-roster-section"><header class="save-roster-heading"><span class="save-section-heading">${mdIcon("users")}<h4>小组列表</h4></span><input type="search" data-group-search autocomplete="off" placeholder="搜索小组" aria-label="搜索小组"></header>
   <form id="saveGroupForm" class="save-roster-form"><label class="save-group-name">小组名称<input id="saveGroupName" autocomplete="off" maxlength="200" required placeholder="新小组名称"></label><label class="save-group-color">小组色<input id="saveGroupColor" type="color" value="#19c8b9"></label><div class="save-form-actions"><button class="btn btn-primary" type="submit" id="saveGroupAdd">新增小组</button><button type="button" class="btn" data-group-cancel hidden>取消编辑</button></div></form>
   <section data-member-editor hidden><h4 data-member-title></h4><p>学生同一时间只属于一个小组；未勾选的原成员会保留在未分组名单中。</p><label>搜索学生（学号或姓名）<input type="search" data-member-search autocomplete="off" placeholder="输入学号或姓名"></label><div data-member-options class="save-member-options"></div><button type="button" class="btn btn-primary" data-member-save>保存成员</button><button type="button" class="btn" data-member-close>取消</button></section>
   <div data-save-groups></div></section></div>
   <input hidden type="file" accept=".json" data-save-file><input hidden type="file" accept="image/png,image/jpeg,image/webp" data-avatar-file><input hidden multiple type="file" accept="image/png,image/jpeg,image/webp" data-batch-file>`;
    const title = parent.querySelector(".ui-settings-title");
    if (title) title.after(mounted);
    else parent.prepend(mounted);
    mounted
      .querySelector("[data-member-search]")
      .addEventListener("input", (event) => {
        const query = event.target.value.trim().toLocaleLowerCase();
        for (const label of mounted.querySelectorAll(
          "[data-member-options] label",
        ))
          label.hidden = !label.textContent.toLocaleLowerCase().includes(query);
      });
    const handle = (fn) => async (event) => {
      try {
        await fn(event);
      } catch (error) {
        message(error.message);
        console.error("存档工作区操作失败", error);
      }
    };
    const currentContext = (context) => {
      const now = SaveManager.context();
      return (
        context?.saveId === now?.saveId &&
        context?.generation === now?.generation
      );
    };
    const formSubmission = (kind, operation) =>
      handle(async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        if (form.dataset.saving) return;
        const context = SaveManager.context();
        const controls = [
          ...form.querySelectorAll("input,select,button"),
          ...mounted.querySelectorAll(`[data-edit-${kind}]`),
        ];
        const disabled = controls.map((el) => [el, el.disabled]);
        form.dataset.saving = "true";
        form.setAttribute("aria-busy", "true");
        controls.forEach((el) => (el.disabled = true));
        try {
          await operation(event, context);
        } finally {
          delete form.dataset.saving;
          form.removeAttribute("aria-busy");
          for (const [el, before] of disabled)
            if (el.isConnected) el.disabled = before;
        }
      });
    for (const kind of ["student", "group"])
      mounted
        .querySelector(`[data-${kind}-search]`)
        .addEventListener("input", () => filterRows(kind));
    mounted.querySelector("#saveGroupForm").addEventListener(
      "submit",
      formSubmission("group", async (event, context) => {
        event.preventDefault();
        const editing = event.target.dataset.editing;
        const details = {
          name: mounted.querySelector("#saveGroupName").value,
          color: mounted.querySelector("#saveGroupColor").value,
        };
        const result = await SaveManager.edit(
          editing ? "编辑小组" : "新增小组",
          (doc) => {
            if (!currentContext(context) || doc.saveId !== context.saveId)
              throw Error("存档已切换，请重新提交");
            return editing
              ? SaveRoster.editGroup(doc, editing, details)
              : SaveRoster.addGroup(doc, details);
          },
        );
        if (!result.ok || !result.persisted)
          throw Error(result.error || "未保存");
        if (!currentContext(context)) return;
        resetGroupForm();
        message(editing ? "小组修改已保存" : "小组已新增");
        await render();
      }),
    );
    mounted.querySelector("#saveStudentForm").addEventListener(
      "submit",
      formSubmission("student", async (event, context) => {
        event.preventDefault();
        const name = mounted.querySelector("#saveStudentName"),
          number = mounted.querySelector("#saveStudentNumber");
        const editing = event.target.dataset.editing;
        const groupUid =
          mounted.querySelector("#saveStudentGroup").value || null;
        const details = {
          displayName: name.value,
          number: number.value,
          groupUid,
        };
        const result = await SaveManager.edit(
          editing ? "编辑学生" : "新增学生",
          (doc) => {
            if (!currentContext(context) || doc.saveId !== context.saveId)
              throw Error("存档已切换，请重新提交");
            return editing
              ? SaveRoster.editStudent(doc, editing, details)
              : SaveRoster.addStudent(doc, details);
          },
        );
        if (!result.ok || !result.persisted)
          throw Error(result.error || "未保存");
        if (!currentContext(context)) return;
        resetStudentForm();
        message(editing ? "学生修改已保存" : "学生已新增并保存");
        render();
      }),
    );
    mounted.addEventListener(
      "click",
      handle(async (event) => {
        const button = event.target.closest("button");
        if (!button) return;
        if (button.hasAttribute("data-student-cancel")) resetStudentForm();
        if (button.hasAttribute("data-group-cancel")) resetGroupForm();
        if (button.dataset.editGroup) {
          if (mounted.querySelector("#saveGroupForm").dataset.saving) return;
          editGroup(button.dataset.editGroup);
        }
        if (
          button.hasAttribute("data-save-trash") ||
          button.hasAttribute("data-save-restore")
        ) {
          const trash = button.hasAttribute("data-save-trash"),
            select = mounted.querySelector(
              trash ? "[data-save-inactive]" : "[data-save-trash-list]",
            ),
            option = select.selectedOptions[0];
          if (!select.value) throw Error("请先选择存档");
          const id = select.value,
            revision = Number(option.dataset.revision),
            context = SaveManager.context();
          if (
            trash &&
            !(await themeConfirm(
              `将「${option.textContent}」移入回收站？原文件和头像将保留，可以恢复。`,
              { title: "移除存档", danger: true, confirmText: "移入回收站" },
            ))
          )
            return;
          const result = await SaveManager.setTrashed(id, trash, {
            context,
            revision,
          });
          if (!result.ok)
            throw Error(result.error || result.message || result.code);
          message(
            trash
              ? "已移入回收站，原文件仍保留。"
              : "存档已恢复，可以切换使用。",
          );
        }
        if (button.hasAttribute("data-save-retry")) {
          await SaveManager.retry();
          lastRoster = "";
          await render();
        }
        if (button.dataset.avatarId) {
          avatarTarget = {
            type: button.dataset.avatarType,
            id: button.dataset.avatarId,
            context: SaveManager.context(),
          };
          const target = avatarTarget;
          AvatarPresetPicker.open({
            target,
            onUpload: () => mounted.querySelector("[data-avatar-file]").click(),
            onChoose: (file) => setAvatarFiles([file], target),
            onClear: async () => {
              const now = SaveManager.context();
              if (
                now.saveId !== target.context.saveId ||
                now.generation !== target.context.generation
              )
                throw Error("存档已切换，请重新选择");
              await root.SaveWorkspace.clearAvatar(target.type, target.id);
            },
          });
        }
        if (button.dataset.editStudent) {
          if (mounted.querySelector("#saveStudentForm").dataset.saving) return;
          editStudent(button.dataset.editStudent);
        }
        if (button.dataset.members) openMembers(button.dataset.members);
        if (button.hasAttribute("data-save-import"))
          mounted.querySelector("[data-save-file]").click();
        if (button.hasAttribute("data-batch-avatar")) {
          batchContext = SaveManager.context();
          mounted.querySelector("[data-batch-file]").click();
        }
        if (
          button.hasAttribute("data-save-new") ||
          button.hasAttribute("data-save-copy")
        ) {
          const result = await SaveManager.create({
            name: mounted.querySelector("[data-save-name]").value || "新课堂",
            copy: button.hasAttribute("data-save-copy"),
          });
          if (!result.ok)
            throw Error(result.error || result.message || result.code);
          lastRoster = "";
          await render();
        }
        if (button.hasAttribute("data-save-rename")) {
          const result = await SaveManager.rename(
            mounted.querySelector("[data-save-name]").value,
          );
          if (!result.ok)
            throw Error(result.error || result.message || result.code);
          lastRoster = "";
          await render();
        }
        if (button.hasAttribute("data-save-export"))
          await SaveTransferProgress.run(
            {
              title: "导出完整存档（含头像）",
              badge: "download",
              initialStage: "正在准备存档数据…",
            },
            async (progress) => {
              const bundle = await SaveManager.exportCurrent({
                onProgress: (p) => progress.update(p),
              });
              progress.update({
                percent: 90,
                stage: "正在生成 JSON 存档文件…",
              });
              await progress.tick();
              download(
                bundle,
                SaveManager.rosterView().name + ".godpower-save.json",
              );
              await progress.finish("存档导出已完成");
            },
          );
        if (button.hasAttribute("data-member-close"))
          mounted.querySelector("[data-member-editor]").hidden = true;
        if (button.hasAttribute("data-member-save")) {
          const panel = mounted.querySelector("[data-member-editor]");
          if (panel.dataset.saveId !== SaveManager.rosterView()?.saveId)
            throw Error("存档已切换，请重新选择");
          const ids = [...panel.querySelectorAll("input:checked")].map(
            (i) => i.value,
          );
          const result = await SaveManager.edit("调整小组成员", (doc) =>
            SaveRoster.assign(doc, panel.dataset.groupUid, ids),
          );
          if (!result.ok || !result.persisted)
            throw Error(result.error || "未保存");
          panel.hidden = true;
          render();
        }
      }),
    );
    mounted.querySelector("[data-avatar-file]").addEventListener(
      "change",
      handle(async (event) => {
        const files = [...event.target.files];
        event.target.value = "";
        root.document.getElementById("avatarPresetDialog")?.close?.();
        if (files.length) await setAvatarFiles(files, avatarTarget);
      }),
    );
    mounted.querySelector("[data-batch-file]").addEventListener(
      "change",
      handle(async (event) => {
        const files = [...event.target.files];
        event.target.value = "";
        if (files.length) await setAvatarFiles(files, null);
      }),
    );
    mounted.querySelector("[data-save-file]").addEventListener(
      "change",
      handle(async (event) => {
        const file = event.target.files[0];
        event.target.value = "";
        if (!file) return;
        if (state.isLocked) {
          openPwdModal();
          return;
        }
        if (file.size > 128 * 1024 * 1024) throw Error("存档文件超过128MB");
        await SaveTransferProgress.run(
          {
            title: "导入课堂存档",
            badge: "upload",
            initialStage: `正在读取文件（${Math.max(1, Math.round(file.size / 1024))} KB）…`,
          },
          async (progress) => {
            progress.update({ percent: 15, stage: "正在读取存档文件…" });
            await progress.tick();
            const rawText = await file.text();
            progress.update({ percent: 26, stage: "正在校验存档格式…" });
            await progress.tick();
            const preview = await SaveManager.previewSource(
              rawText,
              file.name.replace(/\.json$/i, ""),
              { onProgress: (p) => progress.update(p) },
            );
            const info = preview.report;
            await progress.pause();
            if (
              !(await themeConfirm(
                `导入 ${preview.documents.length} 份存档、${info.students} 名学生。当前存档会保留，成功保存后切换。`,
                { title: "导入存档", confirmText: "导入并切换" },
              ))
            )
              return;
            await progress.resume({
              percent: 60,
              stage: "正在写入课堂存档与头像资源…",
            });
            const result = await SaveManager.importSource(preview, {
              onProgress: (p) => progress.update(p),
              allowActiveTransfer: true,
            });
            if (!result.ok)
              throw Error(result.error || result.message || result.code);
            lastRoster = "";
            render();
            await progress.finish("存档导入完成，已切换当前课堂");
          },
        );
      }),
    );
    mounted.querySelector("[data-save-select]").addEventListener(
      "change",
      handle(async (event) => {
        const result = await SaveManager.switchTo(event.target.value);
        if (!result.ok)
          throw Error(result.error || result.message || result.code);
        lastRoster = "";
        render();
      }),
    );
    root.addEventListener("godpower:save-status", () => {
      dirty = true;
      if (isVisible()) void render();
    });
    root.addEventListener("godpower:save-library-changed", () => {
      lastRoster = "";
      dirty = true;
      if (isVisible()) void render();
    });
    root.addEventListener("pagehide", revoke, { once: true });
    SaveManager.ready().then(() => {
      dirty = true;
      if (isVisible()) void render();
    });
    return mounted;
  }
  root.SaveWorkspace = Object.freeze({
    mount,
    render,
    flush,
    openMembers,
    setAvatarFiles,
    async clearAvatar(type, id) {
      const result = await SaveManager.edit("清除名单头像", (doc) =>
        SaveRoster.setAvatar(doc, type, id, null),
      );
      if (!result.ok || !result.persisted)
        throw Error(result.error || "头像未保存");
      dirty = true;
      await render();
      return result;
    },
  });
})(globalThis);
