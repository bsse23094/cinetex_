import {LibraryHeadingComponent} from '../../../shared/components/library-heading.component';
import {ContinueComponent} from '../../../shared/components/continue.component';
import { FocusTrapDirective } from '../../../shared/directives/focus-trap.directive';



import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MovieList } from '../../../core/models/list.model';
import { StorageService, mediaKey } from '../../../core/services/storage.service';

@Component({
  selector: 'app-list-manager',
  templateUrl: './list-manager.component.html',
  styleUrls: ['./list-manager.component.css'],
  standalone: true,
  imports: [LibraryHeadingComponent, ContinueComponent, FocusTrapDirective, CommonModule, FormsModule, RouterModule]
})
export class ListManagerComponent implements OnInit {
  pendingDelete: MovieList | null = null;
  private artwork = new Map<number,string>();
  lists: MovieList[] = [];
  newListTitle = '';

  constructor(
    private storage: StorageService
  ) {}

  ngOnInit() {
    this.artwork = new Map(this.storage.getMovies().map(movie => [mediaKey(movie), movie.poster_path]));
    this.lists = this.storage.getLists();
  }

  addList() {
    if (!this.newListTitle.trim()) return;
    const newList: MovieList = {
      id: this.newListTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString(36),
      title: this.newListTitle.trim(),
      movies: [],
      created: new Date(),
      updated: new Date(),
      isPublic: false,
      userId: 'me'
    };
    this.storage.addList(newList);
    this.lists = this.storage.getLists();
    this.newListTitle = '';
  }

  getMoviePoster(movieId: number): string {
    const path = this.artwork.get(movieId);
    if (!path) return 'assets/no-poster.svg';
    if (path.startsWith('http')) return path;
    return 'https://image.tmdb.org/t/p/w500' + path;
  }

  deleteList(listId: string) {
    this.storage.deleteList(listId);
    this.lists = this.storage.getLists();
  }
}
