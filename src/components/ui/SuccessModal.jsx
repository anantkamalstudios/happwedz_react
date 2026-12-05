import React from "react";
import { FiCheckCircle } from "react-icons/fi";

const SuccessModal = ({ isOpen, onClose, message }) => {
  if (!isOpen) return null;

  return (
    <div
      className="modal show d-block hw-success-modal"
      tabIndex="-1"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <style>{`
        .hw-success-modal {
          background-color: rgba(17, 24, 39, 0.52);
          z-index: 1055;
        }
        .hw-success-modal .modal-dialog {
          max-width: 440px !important;
          margin: 1.5rem auto !important;
          padding: 0 16px;
        }
        .hw-success-modal .modal-content {
          border: 1px solid #fce7f3 !important;
          border-radius: 18px !important;
          box-shadow: 0 24px 48px rgba(17, 24, 39, 0.2) !important;
          overflow: hidden;
          background: #ffffff !important;
        }
        .hw-success-modal .modal-header {
          background: #ffffff !important;
          color: #111827 !important;
          border-bottom: 1px solid #fce7f3 !important;
          padding: 16px 20px !important;
        }
        .hw-success-modal .modal-title {
          font-weight: 700 !important;
          font-size: 18px !important;
          color: #111827 !important;
        }
        .hw-success-modal .modal-body {
          padding: 26px 22px 14px !important;
          text-align: center;
        }
        .hw-success-modal__icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 64px;
          height: 64px;
          border-radius: 50%;
          background: #ecfdf5;
          color: #16a34a;
          margin-bottom: 14px;
        }
        .hw-success-modal__message {
          margin: 0;
          font-size: 15px;
          color: #374151;
          line-height: 1.5;
        }
        .hw-success-modal .modal-footer {
          border-top: 0 !important;
          padding: 10px 22px 24px !important;
          justify-content: center !important;
        }
        .hw-success-modal__btn {
          width: auto !important;
          min-width: 130px;
          border: none !important;
          border-radius: 999px !important;
          padding: 10px 28px !important;
          background: linear-gradient(135deg, #ed1173 0%, #c2185b 100%) !important;
          color: #ffffff !important;
          font-weight: 600 !important;
          font-size: 14px !important;
          cursor: pointer;
          box-shadow: 0 6px 16px rgba(237, 17, 115, 0.28);
          transition: transform 0.15s ease, box-shadow 0.15s ease;
        }
        .hw-success-modal__btn:hover {
          background: linear-gradient(135deg, #c2185b 0%, #9d174d 100%) !important;
          color: #ffffff !important;
          transform: translateY(-1px);
          box-shadow: 0 8px 20px rgba(237, 17, 115, 0.36);
        }
      `}</style>
      <div
        className="modal-dialog modal-dialog-centered"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">Success!</h5>
            <button
              type="button"
              className="btn-close"
              aria-label="Close"
              onClick={onClose}
            />
          </div>
          <div className="modal-body">
            <div className="hw-success-modal__icon">
              <FiCheckCircle size={34} />
            </div>
            <p className="hw-success-modal__message">{message}</p>
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="hw-success-modal__btn"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SuccessModal;
