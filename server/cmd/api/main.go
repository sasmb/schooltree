// Command api serves the FGC Records REST API.
//
//	DEMO_AUTH=true  accept the X-Demo-User header (seeded test accounts). Never enable in production.
//	ADDR=:8080      listen address
//	WEB_DIR=...     optional: also serve the built Angular app from this folder
package main

import (
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/sasmb/school-records/server/internal/httpapi"
	"github.com/sasmb/school-records/server/internal/store"
)

func main() {
	db, err := store.NewMemoryStore()
	if err != nil {
		log.Fatalf("load seed: %v", err)
	}
	demo := os.Getenv("DEMO_AUTH") == "true"
	api := httpapi.New(db, demo).Routes()

	handler := api
	if dir := os.Getenv("WEB_DIR"); dir != "" {
		files := http.FileServer(http.Dir(dir))
		handler = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if strings.HasPrefix(r.URL.Path, "/api/") || r.URL.Path == "/healthz" {
				api.ServeHTTP(w, r)
				return
			}
			files.ServeHTTP(w, r)
		})
	}

	addr := envOr("ADDR", ":8080")
	srv := &http.Server{Addr: addr, Handler: handler, ReadHeaderTimeout: 10 * time.Second}
	log.Printf("FGC Records API on %s (demo auth: %v)", addr, demo)
	log.Fatal(srv.ListenAndServe())
}

func envOr(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}
