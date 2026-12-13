import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-footer',
  templateUrl: './footer.component.html',
  styleUrls: ['./footer.component.css'],
  standalone: true,
  imports: [CommonModule, RouterModule]
})
export class FooterComponent {
  backToTop(): void {
    document.getElementById('main-content')?.focus();
    window.scrollTo(0, 0);
  }

  currentYear = new Date().getFullYear();
}
