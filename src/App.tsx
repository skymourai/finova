
    
  
                      opened_at: event.target.value,
                    })
                  }
                />
              </label>

              <label className="form-field">
                <span>Notes (facultatif)</span>
                <textarea
                  rows={3}
                  maxLength={1000}
                  placeholder="Informations complémentaires..."
                  value={positionForm.notes}
                  onChange={(event) =>
                    setPositionForm({
                      ...positionForm,
                      notes: event.target.value,
                    })
                  }
                />
              </label>

              {positionForm.quantity && positionForm.average_cost && (
                <div className="valuation-info">
                  <TrendingUp size={17} />
                  <span>
                    Coût d'acquisition estimé :{" "}
                    <strong>
                      {displayEuro(
                        Number(positionForm.quantity) *
                          Number(positionForm.average_cost),
                        positionForm.cost_currency
                      )}
                    </strong>
                  </span>
                </div>
              )}

              {error && <div className="form-error">{error}</div>}

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setPositionModalOpen(false)}
                  disabled={saving}
                >
                  Annuler
                </button>
                <button type="submit" className="primary-button" disabled={saving}>
                  {saving
                    ? "Enregistrement…"
                    : editingPosition
                      ? "Enregistrer les modifications"
                      : "Ajouter la position"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {debtModalOpen && (
        <div className="modal-overlay" onClick={() => !saving && setDebtModalOpen(false)}>
          <div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="debt-modal-title" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <p className="eyebrow">DETTES / CRÉANCES</p>
                <h2 id="debt-modal-title">{editingDebt ? "Modifier la dette" : "Ajouter une dette"}</h2>
                <p className="muted">Renseigne le capital initial et le montant qu'il te reste à rembourser.</p>
              </div>
              <button className="icon-button" aria-label="Fermer" onClick={() => !saving && setDebtModalOpen(false)} disabled={saving}><X size={19} /></button>
            </div>

            <form onSubmit={saveDebt}>
              <label className="form-field">
                <span>Nom de la dette *</span>
                <input autoFocus required maxLength={120} placeholder="Ex. Crédit immobilier résidence principale" value={debtForm.name} onChange={(event) => setDebtForm({ ...debtForm, name: event.target.value })} />
              </label>
              <label className="form-field">
                <span>Type de dette *</span>
                <select value={debtForm.debt_type} onChange={(event) => setDebtForm({ ...debtForm, debt_type: event.target.value })}>
                  {debtTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                </select>
              </label>
              <label className="form-field">
                <span>Montant initial (€) *</span>
                <input type="number" required min="0.01" step="0.01" placeholder="Ex. 150000" value={debtForm.initial_amount} onChange={(event) => setDebtForm({ ...debtForm, initial_amount: event.target.value })} />
              </label>
              <label className="form-field">
                <span>Capital restant dû (€) *</span>
                <input type="number" required min="0" step="0.01" placeholder="Ex. 128500" value={debtForm.remaining_amount} onChange={(event) => setDebtForm({ ...debtForm, remaining_amount: event.target.value })} />
              </label>
              <label className="form-field">
                <span>Mensualité (€) (facultatif)</span>
                <input type="number" min="0" step="0.01" placeholder="Ex. 750" value={debtForm.monthly_payment} onChange={(event) => setDebtForm({ ...debtForm, monthly_payment: event.target.value })} />
              </label>
              <label className="form-field">
                <span>Taux d'intérêt (%) (facultatif)</span>
                <input type="number" min="0" max="100" step="0.001" placeholder="Ex. 3,25" value={debtForm.interest_rate} onChange={(event) => setDebtForm({ ...debtForm, interest_rate: event.target.value })} />
              </label>
              <label className="form-field">
                <span>Date de fin prévue (facultatif)</span>
                <input type="date" value={debtForm.due_date} onChange={(event) => setDebtForm({ ...debtForm, due_date: event.target.value })} />
              </label>
              <label className="form-field">
                <span>Notes (facultatif)</span>
                <textarea rows={3} maxLength={1000} placeholder="Informations complémentaires…" value={debtForm.notes} onChange={(event) => setDebtForm({ ...debtForm, notes: event.target.value })} />
              </label>
              <div className="valuation-info"><ShieldCheck size={17} /><span>Ces informations sont enregistrées séparément de tes comptes et de tes investissements.</span></div>
              {error && <div className="form-error">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setDebtModalOpen(false)} disabled={saving}>Annuler</button>
                <button type="submit" className="primary-button" disabled={saving}>{saving ? "Enregistrement…" : editingDebt ? "Enregistrer les modifications" : "Ajouter la dette"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

