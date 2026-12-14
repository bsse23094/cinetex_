import { Component, ElementRef, EventEmitter, ViewChild, afterNextRender, inject, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Movie } from '../../../core/models/movie.model';
import { MovieList } from '../../../core/models/list.model';
import { StorageService, mediaKey } from '../../../core/services/storage.service';

@Component({
  selector: 'app-list-selector',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './list-selector.component.html',
  styleUrl: './list-selector.component.css'
})
export class ListSelectorComponent {
  @Input({ required: true }) movie!: Movie;
  @Output() closed = new EventEmitter<void>();
  @ViewChild('dialog') private dialog?: ElementRef<HTMLDialogElement>;
  constructor() {
    afterNextRender(() => {
      const dialog = this.dialog?.nativeElement;
      if (dialog?.isConnected && !dialog.open) dialog.showModal();
    });
  }

  private storage = inject(StorageService);
  lists: MovieList[] = this.storage.getLists();
  selected = new Set<string>();
  title = '';

  get key(){return mediaKey(this.movie);}
  toggle(id: string) {
    if (this.selected.has(id)) this.selected.delete(id);
    else this.selected.add(id);
  }

  save() {
    const title = this.title.trim();
    if (title) {
      const id = 'collection-' + Date.now().toString(36);
      this.storage.addList({ id, title, movies: [], created: new Date(), updated: new Date(), isPublic: false, userId: 'me' });
      this.selected.add(id);
    }
    for (const id of this.selected) this.storage.addMovieToList(id, this.movie);
    this.closed.emit();
  }
}
