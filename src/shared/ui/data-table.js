const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

function text(value) {
  return String(value ?? '').toLocaleLowerCase('pt-BR');
}

function sortableValue(row, key) {
  const raw = row.dataset[key] ?? '';
  const numeric = Number(raw);
  if (raw !== '' && Number.isFinite(numeric)) return numeric;
  return raw;
}

function compareRows(key, direction) {
  return (rowA, rowB) => {
    const valueA = sortableValue(rowA, key);
    const valueB = sortableValue(rowB, key);
    const result = typeof valueA === 'number' && typeof valueB === 'number'
      ? valueA - valueB
      : collator.compare(String(valueA), String(valueB));
    return direction === 'asc' ? result : -result;
  };
}

function visibleRows(rows) {
  return rows.filter((row) => !row.hidden);
}

function selectedRows(rows) {
  return rows.filter((row) => row.querySelector('[data-row-check]')?.checked);
}

export function enhanceDataTables(root = document) {
  root.querySelectorAll('[data-table]').forEach((container) => {
    if (container.dataset.enhanced === 'true') return;
    container.dataset.enhanced = 'true';

    const tbody = container.querySelector('tbody');
    if (!tbody) return;

    const rows = [...tbody.querySelectorAll('tr')];
    const searchInput = container.querySelector('[data-table-search]');
    const statusFilter = container.querySelector('[data-table-status]');
    const clearFilters = container.querySelector('[data-table-clear]');
    const headerCheck = container.querySelector('[data-table-check-all]');
    const clearSelection = container.querySelector('[data-table-clear-selection]');
    const bulkBar = container.querySelector('[data-bulk-bar]');
    const bulkCount = container.querySelector('[data-bulk-count]');
    const empty = container.querySelector('[data-table-empty]');
    const pagination = container.querySelector('[data-table-pagination]');
    const pageInfo = container.querySelector('[data-page-info]');
    const prevButton = container.querySelector('[data-page-prev]');
    const nextButton = container.querySelector('[data-page-next]');
    const sortButtons = [...container.querySelectorAll('[data-sort-key]')];
    const pageSize = Number(container.dataset.pageSize || 10);
    const state = {
      page: 1,
      sortKey: container.dataset.sortKey || '',
      sortDirection: container.dataset.sortDirection || 'asc'
    };

    function filteredRows() {
      const query = text(searchInput?.value).trim();
      const status = statusFilter?.value ?? 'all';

      const filtered = rows.filter((row) => {
        const matchesSearch = !query || text(row.dataset.search).includes(query);
        const matchesStatus = status === 'all' || row.dataset.status === status;
        return matchesSearch && matchesStatus;
      });

      if (state.sortKey) filtered.sort(compareRows(state.sortKey, state.sortDirection));
      return filtered;
    }

    function syncBulkState() {
      const selected = selectedRows(rows);
      const visible = visibleRows(rows);

      if (bulkBar) bulkBar.hidden = selected.length === 0;
      if (bulkCount) bulkCount.textContent = String(selected.length);
      if (headerCheck) {
        headerCheck.checked = visible.length > 0 && visible.every((row) => row.querySelector('[data-row-check]')?.checked);
        headerCheck.indeterminate = selected.length > 0 && !headerCheck.checked;
      }
    }

    function render() {
      const filtered = filteredRows();
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      state.page = Math.min(state.page, totalPages);

      const pageStart = pagination ? (state.page - 1) * pageSize : 0;
      const pageRows = pagination ? filtered.slice(pageStart, pageStart + pageSize) : filtered;

      rows.forEach((row) => {
        row.hidden = true;
      });
      pageRows.forEach((row) => {
        row.hidden = false;
        tbody.appendChild(row);
      });

      if (empty) empty.hidden = filtered.length > 0;
      if (pageInfo) {
        const first = filtered.length ? pageStart + 1 : 0;
        const last = Math.min(pageStart + pageSize, filtered.length);
        pageInfo.textContent = `${first}-${last} de ${filtered.length}`;
      }
      if (prevButton) prevButton.disabled = state.page <= 1;
      if (nextButton) nextButton.disabled = state.page >= totalPages;

      sortButtons.forEach((button) => {
        const active = button.dataset.sortKey === state.sortKey;
        button.setAttribute('aria-sort', active ? (state.sortDirection === 'asc' ? 'ascending' : 'descending') : 'none');
      });

      syncBulkState();
    }

    searchInput?.addEventListener('input', () => {
      state.page = 1;
      render();
    });

    statusFilter?.addEventListener('change', () => {
      state.page = 1;
      render();
    });

    clearFilters?.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      if (statusFilter) statusFilter.value = 'all';
      state.page = 1;
      render();
    });

    sortButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.sortKey;
        state.sortDirection = state.sortKey === key && state.sortDirection === 'asc' ? 'desc' : 'asc';
        state.sortKey = key;
        render();
      });
    });

    prevButton?.addEventListener('click', () => {
      state.page -= 1;
      render();
    });

    nextButton?.addEventListener('click', () => {
      state.page += 1;
      render();
    });

    headerCheck?.addEventListener('change', () => {
      visibleRows(rows).forEach((row) => {
        const check = row.querySelector('[data-row-check]');
        if (check) check.checked = headerCheck.checked;
      });
      syncBulkState();
    });

    clearSelection?.addEventListener('click', () => {
      rows.forEach((row) => {
        const check = row.querySelector('[data-row-check]');
        if (check) check.checked = false;
      });
      syncBulkState();
    });

    rows.forEach((row) => {
      row.querySelector('[data-row-check]')?.addEventListener('change', syncBulkState);
    });

    render();
  });
}
