
import { createClient } from 'redis';

export const redisClient = createClient({
  url: process.env.REDIS_URL || 'redis://redis:6379',
  disableOfflineQueue: true,
  socket: {
    connectTimeout: 3000,
    reconnectStrategy: false
  }
});

redisClient.on('error', (error) => {
  console.error('Redis error:', error.message);
});

export async function connectRedis() {
  try {
    await redisClient.connect();
    console.log('Redis connected successfully');
  } catch (error) {
    console.warn('Redis unavailable:', error.message);
  }
}

//	Créer le client Redis
//REDIS_URL	Récupérer l'adresse depuis Docker Compose
//connectTimeout	Limiter le délai de connexion à 3 secondes
//reconnectStrategy: false	Éviter les tentatives de reconnexion en boucle
//connectRedis()	Établir la connexion
//try/catch	Éviter de bloquer le démarrage du catalogue si Redis est indisponible