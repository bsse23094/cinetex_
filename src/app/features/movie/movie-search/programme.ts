import { Movie } from '../../../core/models/movie.model';

export interface ProgrammeFilm extends Movie {
  accent: string;
  director: string;
  duration: string;
  genre: string;
}

export const programme: ProgrammeFilm[] = [
  {
    id: 693134,
    title: 'Dune: Part Two',
    accent: '#93421e',
    director: 'Denis Villeneuve',
    duration: '2h 47m',
    genre: 'Sci-Fi, Adventure',
    release_date: '2024-02-27',
    vote_average: 8.1,
    poster_path: '/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg',
    backdrop_path: '/eZ239CUp1d6OryZEBPnO2n87gMG.jpg',
    overview:
      'On the sands of Arrakis, Paul Atreides must choose between the woman he loves and the future of an empire.',
  },
  {
    id: 335984,
    title: 'Blade Runner 2049',
    accent: '#653432',
    director: 'Denis Villeneuve',
    duration: '2h 44m',
    genre: 'Sci-Fi, Thriller',
    release_date: '2017-10-04',
    vote_average: 7.6,
    poster_path: '/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg',
    backdrop_path: '/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg',
    overview:
      'Officer K uncovers a long-buried secret that leads him on a search for Rick Deckard, a former blade runner who disappeared thirty years ago.',
  },
  {
    id: 129,
    title: 'Spirited Away',
    accent: '#305a4e',
    director: 'Hayao Miyazaki',
    duration: '2h 05m',
    genre: 'Animation, Fantasy',
    release_date: '2001-07-20',
    vote_average: 8.5,
    poster_path: '/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg',
    backdrop_path: '/mSDsSDwaP3E7dEfUPWy4J0djt4O.jpg',
    overview:
      'When her parents fall under a spell, Chihiro must find her way through a bathhouse for spirits to bring her family home.',
  },
  {
    id: 414906,
    title: 'The Batman',
    accent: '#822920',
    director: 'Matt Reeves',
    duration: '2h 57m',
    genre: 'Crime, Mystery',
    release_date: '2022-03-01',
    vote_average: 7.7,
    poster_path: '/74xTEgt7R36Fpooo50r9T25onhq.jpg',
    backdrop_path: '/rvtdN5XkWAfGX6xDuPL6yYS2seK.jpg',
    overview:
      'A killer leaves a trail of riddles across Gotham, drawing Batman into a web of corruption that reaches back to his own family.',
  },
  {
    id: 157336,
    title: 'Interstellar',
    accent: '#384958',
    director: 'Christopher Nolan',
    duration: '2h 49m',
    genre: 'Sci-Fi, Drama',
    release_date: '2014-11-04',
    vote_average: 8.5,
    poster_path: '/yQvGrMoipbRoddT0ZR8tPoR7NfX.jpg',
    backdrop_path: '/8sNiAPPYU14PUepFNeSNGUTiHW.jpg',
    overview:
      'A pilot leaves his children on a failing Earth and crosses a wormhole in search of a world where they might have a future.',
  },
];
