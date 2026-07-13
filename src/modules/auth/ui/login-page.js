import { signIn, signUp } from '../infrastructure/auth-repository.js';
import { formData, qs, setView } from '../../../shared/utils/dom.js';

export async function renderLoginPage() {
  setView(`
    <section class="auth-page">
      <div class="auth-brand">
        <div class="brand-mark brand-mark--stacked">
          <span class="brand-logo-crop brand-logo-crop--auth">
            <img class="brand-logo-source" src="/src/shared/assets/xiru-events-logo.svg" alt="Xiru Events" />
            <img class="brand-logo-symbol-overlay" src="/src/shared/assets/xiru-events-symbol.svg" alt="" aria-hidden="true" />
          </span>
        </div>

        <div class="auth-copy stack">
          <h1 class="title-md">Eventos claros.<br />Contas justas.</h1>
          <div class="finance-strip">
            <div class="finance-chip"><span>Gestão completa</span><strong>Eventos</strong></div>
            <div class="finance-chip"><span>Financeiro</span><strong>Transparente</strong></div>
          </div>
        </div>
      </div>

      <div class="auth-panel">
        <form class="panel panel-pad stack auth-card" id="auth-form">
          <div class="stack-sm text-center">
            <h2 class="title-md">Bem-vindo ao Xiru Events</h2>
            <p class="gold">Entre para gerenciar seus eventos com clareza e controle.</p>
          </div>

          <hr />

          <div class="field signup-only" hidden>
            <label for="name">Nome</label>
            <input class="input" id="name" name="name" autocomplete="name" />
          </div>

          <div class="field">
            <label for="email">E-mail</label>
            <input class="input" id="email" name="email" type="email" autocomplete="email" placeholder="voce@exemplo.com" required />
          </div>

          <div class="field">
            <label for="password">Senha</label>
            <input class="input" id="password" name="password" type="password" autocomplete="current-password" minlength="8" placeholder="Sua senha" required />
          </div>

          <div class="split-row">
            <label class="muted"><input class="row-check" type="checkbox" /> Lembrar de mim</label>
            <span class="gold">Esqueci minha senha</span>
          </div>

          <button class="btn btn-primary" type="submit">Entrar</button>
          <button class="btn btn-secondary" type="button" id="signup-button">Criar conta</button>
          <p class="muted text-center" id="auth-message">Organize eventos, despesas e pagamentos em um só lugar.</p>
        </form>
      </div>
    </section>
  `);

  qs('#auth-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = formData(event.currentTarget);
    await signIn(data.email, data.password);
    window.XiruNavigate('/dashboard');
  });

  qs('#signup-button').addEventListener('click', async () => {
    const nameField = qs('#name');
    const signupField = qs('.signup-only');
    if (signupField.hidden) {
      signupField.hidden = false;
      nameField.required = true;
      nameField.focus();
      qs('#auth-message').textContent = 'Informe seu nome, e-mail e senha para criar a conta.';
      return;
    }
    const data = formData(qs('#auth-form'));
    await signUp(data.name, data.email, data.password);
    window.XiruNavigate('/dashboard');
  });
}
