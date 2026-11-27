import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { environment } from '../../environments/environment';
import { SessionService } from './session.service';

/** Adds the demo user header. With real sign-in this becomes the session cookie (sent automatically). */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const user = inject(SessionService).user();
  let r = req;
  if (req.url.startsWith('/api/')) r = r.clone({ url: environment.apiBase + req.url });
  if (user) r = r.clone({ setHeaders: { 'X-Demo-User': user.id } });
  return next(r);
};
