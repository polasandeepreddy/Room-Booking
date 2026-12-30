'use client';

import React, { useEffect, useState } from 'react';
import type { RoomSelectionOption } from '@/lib/types';
import { Modal } from '@/components/ui';
import { BookingWizard } from '@/components/BookingWizard';

interface BookingFlowModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialRoomSelection?: RoomSelectionOption;
}

export function BookingFlowModal({ isOpen, onClose, initialRoomSelection = 'auto' }: BookingFlowModalProps) {
  // A fresh key every time the modal opens resets the wizard to step 1.
  const [openCount, setOpenCount] = useState(0);
  useEffect(() => {
    if (isOpen) setOpenCount((c) => c + 1);
  }, [isOpen]);

  return (
    <Modal open={isOpen} onClose={onClose} title="Book your stay" description="Live availability — takes about a minute." size="lg">
      <BookingWizard variant="modal" initialRoomSelection={initialRoomSelection} onClose={onClose} resetKey={openCount} />
    </Modal>
  );
}

export default BookingFlowModal;
