import { renderRoute } from './router.js';
import { signOut } from '../modules/auth/infrastructure/auth-repository.js';
import { setSessionUser } from './session.js';

window.addEventListener('popstate', renderRoute);
document.addEventListener('click', (event) => {
  const signOutButton = event.target.closest('[data-signout]');
  if (signOutButton) {
    event.preventDefault();
    signOutButton.disabled = true;
    signOutButton.textContent = 'Saindo...';
    signOut()
      .then(() => {
        setSessionUser(null);
        navigate('/login');
      })
      .catch(() => {
        signOutButton.disabled = false;
        signOutButton.textContent = 'Sair da conta';
      });
    return;
  }
  const link = event.target.closest('[data-route]');
  if (!link) return;
  event.preventDefault();
  navigate(link.getAttribute('href'));
});

export function navigate(path) {
  const target = new URL(path, window.location.origin);
  if (target.origin !== window.location.origin) return;
  window.history.pushState({}, '', `${target.pathname}${target.search}${target.hash}`);
  renderRoute();
}

window.XiruNavigate = navigate;
renderRoute();
