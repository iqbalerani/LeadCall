import { useEffect, useState } from "react";
import { API_BASE_URL } from "../config/constants";
import useStore from "../store/useStore";

export function useLeads() {
  const [loading, setLoading] = useState(true);
  const { leads, setLeads } = useStore();

  useEffect(() => {
    let isMounted = true;
    async function fetchLeads() {
      setLoading(true);
      try {
        const response = await fetch(`${API_BASE_URL}/api/leads`);
        const data = await response.json();
        if (isMounted) {
          setLeads(data.leads || []);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }
    fetchLeads();
    const timer = window.setInterval(fetchLeads, 10000);
    return () => {
      isMounted = false;
      window.clearInterval(timer);
    };
  }, [setLeads]);

  return { leads, loading };
}
