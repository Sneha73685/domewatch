
import React, { createContext, useCallback, useContext, useState, useEffect, ReactNode } from 'react';
import { connectToDatabase, MockDb, MockMongoClient } from '@/lib/mongodb';

// Provides the in-memory mock database (see src/lib/mongodb.ts). There is no
// real database connection in this prototype.
interface MongoDBContextType {
  client: MockMongoClient | null;
  db: MockDb | null;
  isConnected: boolean;
  isConnecting: boolean;
  error: Error | null;
  reconnect: () => Promise<void>;
}

const MongoDBContext = createContext<MongoDBContextType>({
  client: null,
  db: null,
  isConnected: false,
  isConnecting: false,
  error: null,
  reconnect: async () => {},
});

export const useMongoDb = () => useContext(MongoDBContext);

export const MongoDBProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [client, setClient] = useState<MockMongoClient | null>(null);
  const [db, setDb] = useState<MockDb | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const connect = useCallback(async () => {
    setIsConnecting(true);
    setError(null);

    try {
      const { client: connectedClient, db: connectedDb } = await connectToDatabase();
      setClient(connectedClient);
      setDb(connectedDb);
      setIsConnected(true);
    } catch (err) {
      const connectionError = err instanceof Error ? err : new Error(String(err));
      // Pages that use the store (Countermeasures) notify the user.
      setError(connectionError);
      console.error("Mock database connection error:", connectionError);
    } finally {
      setIsConnecting(false);
    }
  }, []);

  // Connect on initial mount
  useEffect(() => {
    connect();
  }, [connect]);

  // Close the client when it is replaced or the provider unmounts
  useEffect(() => {
    return () => {
      client?.close().catch(console.error);
    };
  }, [client]);

  const reconnect = useCallback(async () => {
    setIsConnected(false);
    setClient(null);
    setDb(null);
    await connect();
  }, [connect]);

  return (
    <MongoDBContext.Provider value={{ client, db, isConnected, isConnecting, error, reconnect }}>
      {children}
    </MongoDBContext.Provider>
  );
};
