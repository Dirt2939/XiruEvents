import { renderShell, icon } from '../../../app/layout.js';
import { createEvent } from '../infrastructure/events-repository.js';
import { escapeHtml, formData, qs, qsa, setView } from '../../../shared/utils/dom.js';
import { todayInputValue } from '../../../shared/utils/date.js';
import { getSessionUser } from '../../../app/session.js';

const categories = ['Churrasco', 'Aniversário', 'Casamento', 'Confraternização', 'Outro'];

const categoryThemes = {
  Churrasco: ['#C9A646', '#7A3E24', '#F0C86A'],
  Aniversário: ['#C96F86', '#6689B5', '#F1D7E0'],
  Casamento: ['#D8C89B', '#F4EFE5', '#B48A3C'],
  Confraternização: ['#7E9D89', '#314A43', '#D6AD58'],
  Outro: ['#C9A646', '#8B6B2B', '#F0C86A']
};

export async function renderEventFormPage() {
  const user = getSessionUser();
  const organizerName = user?.user_metadata?.name || user?.name || user?.email?.split('@')[0] || 'Organizador';

  setView(
    renderShell({
      title: 'Criar evento',
      subtitle: 'Cadastre as informações essenciais para iniciar a organização.',
      sidebarContext: ['Eventos', 'Novo evento'],
      content: `
        <form class="stack create-event-form" id="event-form">
          <div class="event-create-grid">
            <section class="panel panel-pad stack">
              <div>
                <span class="panel-kicker">Informações principais</span>
                <h2 class="title-md">Dados do evento</h2>
                <p class="muted">Nome, local e data usados nas consultas e no fechamento.</p>
              </div>

              <div class="field field-polished">
                <label for="event-name">Nome do evento</label>
                <div class="input-shell">
                  <span class="input-prefix">${icon('events')}</span>
                  <input class="input" id="event-name" name="name" required placeholder="Ex.: Confraternização da equipe" />
                </div>
              </div>

              <div class="field field-polished">
                <label for="event-location">Local</label>
                <div class="input-shell">
                  <span class="input-prefix">${icon('search')}</span>
                  <input class="input" id="event-location" name="location" placeholder="Ex.: Espaço Verona, Porto Alegre - RS" />
                </div>
              </div>

              <div class="create-field-row">
                <div class="field field-polished">
                  <label for="event-date">Data</label>
                  <input class="input" id="event-date" name="event_date" type="date" value="${todayInputValue()}" required />
                </div>
                <div class="field field-polished">
                  <label for="expected-participants">Participantes previstos</label>
                  <input class="input" id="expected-participants" name="expected_participants" type="number" min="1" step="1" required placeholder="Ex.: 80" />
                </div>
              </div>

              <div class="field field-polished">
                <label for="event-organizer">Organizador</label>
                <input class="input" id="event-organizer" value="${escapeHtml(organizerName)}" readonly />
              </div>
            </section>

            <section class="panel panel-pad stack">
              <div>
                <span class="panel-kicker">Configuração</span>
                <h2 class="title-md">Categoria e divisão</h2>
                <p class="muted">Defina o tipo do evento e como as despesas serão distribuídas.</p>
              </div>

              <fieldset class="field category-fieldset">
                <legend>Categoria</legend>
                <div class="category-options">
                  ${categories.map((category, index) => `
                    <label class="category-option ${index === 0 ? 'active' : ''}" data-category-card>
                      <input type="radio" name="category" value="${category}" ${index === 0 ? 'checked' : ''} />
                      <span>${category}</span>
                    </label>
                  `).join('')}
                </div>
              </fieldset>

              <div class="field custom-category-field" id="custom-category-field" hidden>
                <label for="custom-category">Nome da categoria</label>
                <input class="input" id="custom-category" placeholder="Ex.: Formatura, retiro ou workshop" />
              </div>

              <div class="field field-polished">
                <label for="division-method">Forma de divisão das despesas</label>
                <select class="select" id="division-method" name="division_method">
                  <option value="by_consumption">Conforme o consumo de cada pessoa</option>
                  <option value="equal">Igual entre todos os participantes</option>
                </select>
                <small>Essa escolha orienta o cálculo do valor devido por participante.</small>
              </div>
            </section>
          </div>

          <div class="panel panel-pad form-actions create-event-actions">
            <a class="btn btn-secondary" href="/events" data-route>Cancelar</a>
            <button class="btn btn-primary" type="submit">Criar evento</button>
          </div>
        </form>
      `
    })
  );

  const customCategoryField = qs('#custom-category-field');
  const customCategoryInput = qs('#custom-category');

  function selectedCategory() {
    return qs('[name="category"]:checked')?.value || 'Churrasco';
  }

  function syncCategoryState() {
    const category = selectedCategory();
    const isCustom = category === 'Outro';
    qsa('[data-category-card]').forEach((card) => {
      card.classList.toggle('active', qs('input', card).checked);
    });
    customCategoryField.hidden = !isCustom;
    customCategoryInput.required = isCustom;
    if (!isCustom) customCategoryInput.value = '';
    customCategoryInput.setCustomValidity('');
  }

  qsa('[name="category"]').forEach((input) => input.addEventListener('change', syncCategoryState));
  syncCategoryState();

  qs('#event-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = formData(event.currentTarget);
    const selected = data.category;

    if (selected === 'Outro') {
      const customCategory = customCategoryInput.value.trim();
      if (!customCategory) {
        customCategoryInput.setCustomValidity('Informe o nome da categoria.');
        customCategoryInput.reportValidity();
        return;
      }
      data.category = customCategory;
    }

    const theme = categoryThemes[selected] || categoryThemes.Outro;
    data.theme_color = theme[0];
    data.theme_secondary = theme[1];
    data.theme_accent = theme[2];
    data.expected_participants = Number(data.expected_participants || 0);

    const created = await createEvent(data);
    window.XiruNavigate(`/events/${created.id}`);
  });
}
