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
            <h2 class="title-md" id="auth-title">Bem-vindo ao Xiru Events</h2>
            <p class="gold" id="auth-subtitle">Entre para gerenciar seus eventos com clareza e controle.</p>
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

          <button class="btn btn-primary" id="auth-submit" type="submit">Entrar</button>
          <button class="btn btn-secondary" type="button" id="auth-mode-toggle">Criar conta</button>
          <p class="muted text-center" id="auth-message">Organize eventos, despesas e pagamentos em um só lugar.</p>
        </form>
      </div>
    </section>
  `);

  let isSignup = false;
  const form = qs('#auth-form');
  const message = qs('#auth-message');
  const submitButton = qs('#auth-submit');
  const modeToggle = qs('#auth-mode-toggle');
  const nameField = qs('#name');
  const signupField = qs('.signup-only');

  function setMode(signup) {
    isSignup = signup;
    signupField.hidden = !signup;
    nameField.required = signup;
    qs('#auth-title').textContent = signup ? 'Crie sua conta' : 'Bem-vindo ao Xiru Events';
    qs('#auth-subtitle').textContent = signup
      ? 'Informe seus dados para começar a organizar seus eventos.'
      : 'Entre para gerenciar seus eventos com clareza e controle.';
    submitButton.textContent = signup ? 'Criar conta' : 'Entrar';
    modeToggle.textContent = signup ? 'Já tenho uma conta' : 'Criar conta';
    message.textContent = signup
      ? 'Use um e-mail real e uma senha com pelo menos 8 caracteres.'
      : 'Organize eventos, despesas e pagamentos em um só lugar.';
  }

  function authErrorMessage(error) {
    if (error?.code === 'email_address_invalid') {
      return 'Informe um e-mail válido. Endereços de exemplo ou teste não são aceitos pelo Supabase.';
    }
    if (error?.code === 'email_exists') return 'Este e-mail já possui uma conta. Entre com sua senha.';
    if (error?.code === 'email_not_confirmed') return 'Confirme o e-mail enviado antes de entrar.';
    if (error?.code === 'invalid_credentials') return 'E-mail ou senha incorretos.';
    return error?.message || 'Não foi possível concluir a autenticação. Tente novamente.';
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = formData(event.currentTarget);
    const email = String(data.email || '').trim().toLowerCase();
    const password = String(data.password || '');

    submitButton.disabled = true;
    modeToggle.disabled = true;
    message.textContent = isSignup ? 'Criando conta...' : 'Entrando...';

    try {
      if (isSignup) {
        const result = await signUp(String(data.name || '').trim(), email, password);
        if (!result.session) {
          message.textContent = 'Conta criada. Confirme o e-mail enviado para poder entrar.';
          return;
        }
      } else {
        await signIn(email, password);
      }
      window.XiruNavigate('/dashboard');
    } catch (error) {
      message.textContent = authErrorMessage(error);
    } finally {
      submitButton.disabled = false;
      modeToggle.disabled = false;
    }
  });

  modeToggle.addEventListener('click', () => {
    setMode(!isSignup);
    if (isSignup) nameField.focus();
  });
}
