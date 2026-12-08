import { Movie } from '../../../core/models/movie.model';

export interface ProgrammeFilm extends Movie {
  headline: string;
  subtitle: string;
  director: string;
  duration: string;
  genre: string;
}

export const programme: ProgrammeFilm[] = [
  {
    id: 693134, title: 'Dune: Part Two', headline: 'Dune', subtitle: 'Part Two', director: 'Denis Villeneuve', duration: '2h 47m', genre: 'Science fiction',
    release_date: '2024-02-27', vote_average: 8.1, poster_path: '/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg',
    backdrop_path: '/eZ239CUp1d6OryZEBPnO2n87gMG.jpg',
    overview: 'On the sands of Arrakis, Paul Atreides must choose between the woman he loves and the future of an empire.'
  },
  {
    id: 335984, title: 'Blade Runner 2049', headline: 'Blade Runner', subtitle: '2049', director: 'Denis Villeneuve', duration: '2h 44m', genre: 'Neo-noir',
    release_date: '2017-10-04', vote_average: 7.6, poster_path: '/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg',
    backdrop_path: '/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg',
    overview: 'In a rain-soaked Los Angeles, a replicant detective uncovers a secret that sends him searching for a vanished blade runner.'
  },
  {
    id: 157336, title: 'Interstellar', headline: 'Inter', subtitle: 'stellar', director: 'Christopher Nolan', duration: '2h 49m', genre: 'Space odyssey',
    release_date: '2014-11-05', vote_average: 8.5, poster_path: '/yQvGrMoipbRoddT0ZR8tPoR7NfX.jpg',
    backdrop_path: '/8sNiAPPYU14PUepFNeSNGUTiHW.jpg',
    overview: 'A pilot leaves his children on a failing Earth and crosses a wormhole in search of a world where they might have a future.'
  }
];
