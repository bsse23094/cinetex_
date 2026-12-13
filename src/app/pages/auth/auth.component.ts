import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SupabaseAuthService } from '../../core/services/supabase-auth.service';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './auth.component.html',
  styleUrl: './auth.component.css'
})
export class AuthComponent {
  mode: 'signin' | 'signup' = 'signin';
  displayName = '';
  email = '';
  password = '';
  confirmPassword = '';
  isSubmitting = false;
  errorMessage = '';
  noticeMessage = '';

  constructor(private readonly auth: SupabaseAuthService, private readonly router: Router) {}

  setMode(mode: 'signin' | 'signup'): void {
    if (this.isSubmitting) return;
    this.mode = mode;
    this.errorMessage = '';
    this.noticeMessage = '';
  }

  async submit(): Promise<void> {
    this.errorMessage = '';
    this.noticeMessage = '';

    if (this.isSubmitting) return;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.email.trim())) {
      this.errorMessage='Enter a valid email address.';return;
    }
    if (!this.password || (this.mode === 'signup' && this.password.length < 6)) {
      this.errorMessage=this.mode === 'signup' ? 'Use at least six characters.' : 'Enter your password.';return;
    }
    if (this.mode==='signup' && !this.displayName.trim()) {
      this.errorMessage='Enter your display name.';return;
    }
    if (this.mode === 'signup' && this.password !== this.confirmPassword) {
      this.errorMessage = 'Passwords do not match.';
      return;
    }

    this.isSubmitting = true;
    try {
      if (this.mode === 'signin') {
        const error = await this.auth.signIn(this.email.trim(), this.password);
        if (error) this.errorMessage = error;
        else await this.router.navigate(['/search']);
      } else {
        const result = await this.auth.signUp(this.email.trim(), this.password, this.displayName);
        if (result.error) this.errorMessage = result.error;
        else if (result.needsEmailConfirmation) {
          this.noticeMessage = 'Check your inbox to confirm your email, then sign in.';
          this.mode = 'signin';
        } else {
          await this.router.navigate(['/search']);
        }
      }
    } finally {
      this.isSubmitting = false;
    }
  }
}
