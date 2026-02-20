import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { collectionDataQuery } from "@/lib/queries/collections";
import { Collection } from "@/app/types/objects";
import { CollectionDataPayload } from "@/app/types/payloads";

interface UseCollectionDataProps {
  collection: Collection | null;
  id: string | null;
}

export function useCollectionData({ collection, id }: UseCollectionDataProps) {
  const [collectionData, setCollectionData] =
    useState<CollectionDataPayload | null>(null);
  const [ascending, setAscending] = useState(true);
  const [sortOn, setSortOn] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [query, setQuery] = useState("");
  const [usingQuery, setUsingQuery] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const queryClient = useQueryClient();

  const loadCollectionData = async () => {
    if (!collection || !id) return;
    setLoadingData(true);
    if (query.length > 0) {
      if (!usingQuery) {
        setPage(1);
        setUsingQuery(true);
      }
    } else {
      setUsingQuery(false);
    }

    const data = await queryClient.fetchQuery(
      collectionDataQuery({
        userId: id,
        collectionName: collection.name,
        page,
        pageSize,
        sortOn,
        ascending,
        query,
      })
    );
    setCollectionData(data);
    setLoadingData(false);
  };

  useEffect(() => {
    loadCollectionData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, ascending, sortOn, collection, id]);

  return {
    collectionData,
    setCollectionData,
    ascending,
    setAscending,
    sortOn,
    setSortOn,
    page,
    setPage,
    pageSize,
    setPageSize,
    query,
    setQuery,
    usingQuery,
    setUsingQuery,
    loadCollectionData,
    loadingData,
  };
}
