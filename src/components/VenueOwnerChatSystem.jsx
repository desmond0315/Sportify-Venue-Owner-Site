import React, { useState, useEffect, useRef } from 'react';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  doc, 
  Timestamp,
  getDocs 
} from 'firebase/firestore';
import { db } from '../firebase';
import CryptoJS from 'crypto-js';

const VenueOwnerChatSystem = ({ venueOwnerId, venueOwnerName, venueId, venueName }) => {
  const [chats, setChats] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef(null);

  // Encryption functions (matching Flutter implementation)
  const generateKeyFromChatId = (chatId) => {
    return CryptoJS.SHA256(chatId).toString();
  };

  const decryptMessage = (encryptedText, ivString, chatId) => {
    if (!ivString || !encryptedText) return encryptedText;
    
    try {
      const key = CryptoJS.enc.Hex.parse(generateKeyFromChatId(chatId));
      const iv = CryptoJS.enc.Base64.parse(ivString);
      const encrypted = CryptoJS.enc.Base64.parse(encryptedText);
      
      const decrypted = CryptoJS.AES.decrypt(
        { ciphertext: encrypted },
        key,
        { 
          iv: iv, 
          mode: CryptoJS.mode.CBC, 
          padding: CryptoJS.pad.Pkcs7 
        }
      );
      
      return decrypted.toString(CryptoJS.enc.Utf8);
    } catch (e) {
      console.error('Decryption error:', e);
      return '[Encrypted message - unable to decrypt]';
    }
  };

  const encryptMessage = (plainText, chatId) => {
    try {
      const key = CryptoJS.enc.Hex.parse(generateKeyFromChatId(chatId));
      const timestamp = Date.now().toString().padEnd(16, '0').substring(0, 16);
      const iv = CryptoJS.enc.Utf8.parse(timestamp);
      
      const encrypted = CryptoJS.AES.encrypt(plainText, key, {
        iv: iv,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
      });
      
      return {
        encrypted: encrypted.toString(),
        iv: CryptoJS.enc.Base64.stringify(iv)
      };
    } catch (e) {
      console.error('Encryption error:', e);
      return { encrypted: plainText, iv: '' };
    }
  };

  useEffect(() => {
    if (!venueOwnerId) return;

    const chatsQuery = query(
      collection(db, 'chats'),
      where('venueOwnerId', '==', venueOwnerId),
      where('isActive', '==', true),
      orderBy('lastMessageTime', 'desc')
    );

    const unsubscribe = onSnapshot(chatsQuery, (snapshot) => {
      const chatsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setChats(chatsData);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [venueOwnerId]);

  useEffect(() => {
    if (!selectedChat) return;

    const messagesQuery = query(
      collection(db, 'messages'),
      where('chatId', '==', selectedChat.id),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(messagesQuery, (snapshot) => {
      const messagesData = snapshot.docs.map(doc => {
        const data = doc.data();
        const decryptedMessage = data.iv 
          ? decryptMessage(data.message, data.iv, selectedChat.id)
          : data.message;
        
        return {
          id: doc.id,
          ...data,
          decryptedMessage
        };
      });
      setMessages(messagesData.reverse());
      scrollToBottom();
      markMessagesAsRead();
    });

    return () => unsubscribe();
  }, [selectedChat]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const markMessagesAsRead = async () => {
    if (!selectedChat) return;

    try {
      await updateDoc(doc(db, 'chats', selectedChat.id), {
        unreadCountForVenueOwner: 0
      });

      const unreadMessages = query(
        collection(db, 'messages'),
        where('chatId', '==', selectedChat.id),
        where('receiverId', '==', venueOwnerId),
        where('isRead', '==', false)
      );

      const snapshot = await getDocs(unreadMessages);
      snapshot.docs.forEach(async (messageDoc) => {
        await updateDoc(doc(db, 'messages', messageDoc.id), {
          isRead: true
        });
      });
    } catch (error) {
      console.error('Error marking messages as read:', error);
    }
  };

  const sendMessage = async () => {
    if (!messageInput.trim() || !selectedChat || isSending) return;

    setIsSending(true);
    try {
      const { encrypted, iv } = encryptMessage(messageInput, selectedChat.id);
      const messagePreview = messageInput.length > 100 
        ? messageInput.substring(0, 100) + '...'
        : messageInput;

      await addDoc(collection(db, 'messages'), {
        chatId: selectedChat.id,
        senderId: venueOwnerId,
        senderName: venueOwnerName,
        senderRole: 'venue_owner',
        receiverId: selectedChat.studentId,
        message: encrypted,
        iv: iv,
        timestamp: Timestamp.now(),
        isRead: false,
        messageType: 'text',
        metadata: null
      });

      await updateDoc(doc(db, 'chats', selectedChat.id), {
        lastMessage: messagePreview,
        lastMessageSender: venueOwnerId,
        lastMessageTime: Timestamp.now(),
        unreadCountForStudent: (selectedChat.unreadCountForStudent || 0) + 1
      });

      setMessageInput('');
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Failed to send message. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const messageDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    if (messageDate.getTime() === today.getTime()) {
      return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
  };

  if (isLoading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: 'calc(100vh - 120px)',
        minHeight: '600px',
        backgroundColor: '#fafafa',
        borderRadius: '16px',
        border: '1px solid #e5e7eb'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: '48px',
            height: '48px',
            border: '4px solid #f3f4f6',
            borderTop: '4px solid #10b981',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 20px'
          }} />
          <p style={{ 
            color: '#6b7280',
            fontSize: '15px',
            fontWeight: '500'
          }}>
            Loading messages...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      height: 'calc(100vh - 120px)',
      minHeight: '600px',
      backgroundColor: 'white',
      borderRadius: '16px',
      boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
      overflow: 'hidden',
      border: '1px solid #e5e7eb'
    }}>
      {/* Chats List Sidebar */}
      <div style={{
        width: '360px',
        borderRight: '1px solid #e5e7eb',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#fafafa'
      }}>
        {/* Header */}
        <div style={{
          padding: '24px 20px',
          borderBottom: '1px solid #e5e7eb',
          backgroundColor: 'white'
        }}>
          <h2 style={{
            margin: '0 0 6px 0',
            fontSize: '22px',
            fontWeight: '700',
            color: '#111827',
            letterSpacing: '-0.02em'
          }}>
            Messages
          </h2>
          <p style={{
            margin: 0,
            fontSize: '14px',
            color: '#6b7280',
            fontWeight: '400'
          }}>
            {chats.length} {chats.length === 1 ? 'conversation' : 'conversations'}
          </p>
        </div>

        {/* Chat List */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px'
        }}>
          {chats.length === 0 ? (
            <div style={{
              textAlign: 'center',
              padding: '60px 20px',
              color: '#9ca3af'
            }}>
              <div style={{ 
                fontSize: '56px', 
                marginBottom: '16px',
                opacity: '0.5'
              }}>
                💬
              </div>
              <p style={{ 
                margin: 0, 
                fontSize: '15px',
                fontWeight: '500',
                color: '#6b7280'
              }}>
                No conversations yet
              </p>
              <p style={{ 
                margin: '8px 0 0 0', 
                fontSize: '13px',
                color: '#9ca3af'
              }}>
                New messages will appear here
              </p>
            </div>
          ) : (
            chats.map(chat => (
              <div
                key={chat.id}
                onClick={() => setSelectedChat(chat)}
                style={{
                  padding: '14px 16px',
                  marginBottom: '6px',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  backgroundColor: selectedChat?.id === chat.id ? '#ecfdf5' : 'white',
                  border: selectedChat?.id === chat.id ? '2px solid #10b981' : '1px solid #f3f4f6',
                  transition: 'all 0.15s ease',
                  boxShadow: selectedChat?.id === chat.id ? '0 2px 8px rgba(16, 185, 129, 0.1)' : 'none'
                }}
                onMouseEnter={(e) => {
                  if (selectedChat?.id !== chat.id) {
                    e.currentTarget.style.backgroundColor = '#f9fafb';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (selectedChat?.id !== chat.id) {
                    e.currentTarget.style.backgroundColor = 'white';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }
                }}
              >
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px'
                }}>
                  {/* Avatar */}
                  <div style={{
                    width: '48px',
                    height: '48px',
                    minWidth: '48px',
                    borderRadius: '50%',
                    backgroundColor: selectedChat?.id === chat.id ? '#10b981' : '#e0f2fe',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '20px',
                    fontWeight: '700',
                    color: selectedChat?.id === chat.id ? 'white' : '#0891b2',
                    transition: 'all 0.15s ease',
                    boxShadow: selectedChat?.id === chat.id ? '0 4px 12px rgba(16, 185, 129, 0.3)' : 'none'
                  }}>
                    {chat.studentName?.charAt(0).toUpperCase() || 'U'}
                  </div>

                  {/* Content */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '6px'
                    }}>
                      <h4 style={{
                        margin: 0,
                        fontSize: '15px',
                        fontWeight: chat.unreadCountForVenueOwner > 0 ? '700' : '600',
                        color: '#111827',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {chat.studentName}
                      </h4>
                      <span style={{
                        fontSize: '12px',
                        fontWeight: '500',
                        color: chat.unreadCountForVenueOwner > 0 ? '#10b981' : '#9ca3af',
                        marginLeft: '8px'
                      }}>
                        {formatTime(chat.lastMessageTime)}
                      </span>
                    </div>
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      <p style={{
                        margin: 0,
                        fontSize: '13px',
                        color: chat.unreadCountForVenueOwner > 0 ? '#374151' : '#6b7280',
                        fontWeight: chat.unreadCountForVenueOwner > 0 ? '500' : '400',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        flex: 1
                      }}>
                        {chat.lastMessage}
                      </p>
                      {chat.unreadCountForVenueOwner > 0 && (
                        <span style={{
                          backgroundColor: '#10b981',
                          color: 'white',
                          borderRadius: '10px',
                          padding: '3px 9px',
                          fontSize: '11px',
                          fontWeight: '700',
                          minWidth: '20px',
                          textAlign: 'center',
                          boxShadow: '0 2px 4px rgba(16, 185, 129, 0.3)'
                        }}>
                          {chat.unreadCountForVenueOwner}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Chat Messages Area */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#ffffff'
      }}>
        {selectedChat ? (
          <>
            {/* Chat Header */}
            <div style={{
              padding: '20px 28px',
              borderBottom: '1px solid #e5e7eb',
              backgroundColor: 'white',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '50%',
                  backgroundColor: '#10b981',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '22px',
                  fontWeight: '700',
                  color: 'white',
                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)'
                }}>
                  {selectedChat.studentName?.charAt(0).toUpperCase() || 'U'}
                </div>
                <div>
                  <h3 style={{
                    margin: '0 0 4px 0',
                    fontSize: '18px',
                    fontWeight: '700',
                    color: '#111827',
                    letterSpacing: '-0.01em'
                  }}>
                    {selectedChat.studentName}
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      backgroundColor: '#10b981'
                    }} />
                    <p style={{
                      margin: 0,
                      fontSize: '13px',
                      color: '#6b7280',
                      fontWeight: '500'
                    }}>
                      Customer
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Messages Container */}
            <div style={{
              flex: 1,
              overflowY: 'auto',
              padding: '28px',
              background: 'linear-gradient(to bottom, #fafafa 0%, #ffffff 100%)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px'
            }}>
              {messages.map((message, index) => {
                const isMe = message.senderId === venueOwnerId;
                const isSystem = message.messageType === 'system';
                const showTimeHeader = index === 0 || 
                  (messages[index - 1] && 
                   new Date(message.timestamp?.toDate()).toDateString() !== 
                   new Date(messages[index - 1].timestamp?.toDate()).toDateString());

                return (
                  <React.Fragment key={message.id}>
                    {showTimeHeader && (
                      <div style={{
                        textAlign: 'center',
                        margin: '12px 0'
                      }}>
                        <span style={{
                          display: 'inline-block',
                          padding: '6px 14px',
                          backgroundColor: '#f3f4f6',
                          color: '#6b7280',
                          borderRadius: '12px',
                          fontSize: '12px',
                          fontWeight: '600'
                        }}>
                          {new Date(message.timestamp?.toDate()).toLocaleDateString('en-US', { 
                            weekday: 'long', 
                            year: 'numeric', 
                            month: 'long', 
                            day: 'numeric' 
                          })}
                        </span>
                      </div>
                    )}

                    {isSystem ? (
                      <div style={{
                        textAlign: 'center',
                        margin: '16px 0'
                      }}>
                        <div style={{
                          display: 'inline-block',
                          padding: '10px 18px',
                          backgroundColor: '#dbeafe',
                          color: '#1e40af',
                          borderRadius: '20px',
                          fontSize: '13px',
                          fontWeight: '500',
                          border: '1px solid #bfdbfe',
                          boxShadow: '0 2px 4px rgba(59, 130, 246, 0.1)'
                        }}>
                          {message.decryptedMessage || message.message}
                        </div>
                      </div>
                    ) : (
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: isMe ? 'flex-end' : 'flex-start',
                          animation: 'slideIn 0.3s ease'
                        }}
                      >
                        <div style={{
                          maxWidth: '65%',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: isMe ? 'flex-end' : 'flex-start'
                        }}>
                          <div style={{
                            padding: '14px 18px',
                            borderRadius: isMe ? '20px 20px 4px 20px' : '20px 20px 20px 4px',
                            backgroundColor: isMe ? '#10b981' : 'white',
                            color: isMe ? 'white' : '#1f2937',
                            boxShadow: isMe 
                              ? '0 4px 12px rgba(16, 185, 129, 0.25)' 
                              : '0 2px 8px rgba(0, 0, 0, 0.08)',
                            wordBreak: 'break-word',
                            fontSize: '14.5px',
                            lineHeight: '1.5',
                            border: isMe ? 'none' : '1px solid #f3f4f6'
                          }}>
                            {message.decryptedMessage || message.message}
                          </div>
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            marginTop: '6px'
                          }}>
                            <span style={{
                              fontSize: '11px',
                              color: '#9ca3af',
                              fontWeight: '500'
                            }}>
                              {formatTime(message.timestamp)}
                            </span>
                            {isMe && (
                              <span style={{ fontSize: '11px', color: '#9ca3af' }}>
                                ✓✓
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input */}
            <div style={{
              padding: '20px 28px 24px',
              borderTop: '1px solid #e5e7eb',
              backgroundColor: 'white'
            }}>
              <div style={{ 
                display: 'flex', 
                gap: '12px',
                alignItems: 'center'
              }}>
                <input
                  type="text"
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
                  placeholder="Type your message..."
                  disabled={isSending}
                  style={{
                    flex: 1,
                    padding: '14px 20px',
                    border: '2px solid #e5e7eb',
                    borderRadius: '28px',
                    fontSize: '14px',
                    outline: 'none',
                    backgroundColor: '#fafafa',
                    transition: 'all 0.2s ease',
                    fontFamily: 'inherit'
                  }}
                  onFocus={(e) => {
                    e.target.style.borderColor = '#10b981';
                    e.target.style.backgroundColor = 'white';
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = '#e5e7eb';
                    e.target.style.backgroundColor = '#fafafa';
                  }}
                />
                <button
                  onClick={sendMessage}
                  disabled={isSending || !messageInput.trim()}
                  style={{
                    padding: '14px 28px',
                    backgroundColor: isSending || !messageInput.trim() ? '#d1d5db' : '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '28px',
                    cursor: isSending || !messageInput.trim() ? 'not-allowed' : 'pointer',
                    fontSize: '14px',
                    fontWeight: '600',
                    transition: 'all 0.2s ease',
                    boxShadow: isSending || !messageInput.trim() 
                      ? 'none' 
                      : '0 4px 12px rgba(16, 185, 129, 0.3)',
                    transform: isSending || !messageInput.trim() ? 'scale(1)' : 'scale(1)',
                    fontFamily: 'inherit'
                  }}
                  onMouseEnter={(e) => {
                    if (!isSending && messageInput.trim()) {
                      e.target.style.backgroundColor = '#059669';
                      e.target.style.transform = 'translateY(-1px)';
                      e.target.style.boxShadow = '0 6px 16px rgba(16, 185, 129, 0.4)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSending && messageInput.trim()) {
                      e.target.style.backgroundColor = '#10b981';
                      e.target.style.transform = 'translateY(0)';
                      e.target.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.3)';
                    }
                  }}
                >
                  {isSending ? 'Sending...' : 'Send'}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'linear-gradient(135deg, #fafafa 0%, #ffffff 100%)'
          }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ 
                fontSize: '80px', 
                marginBottom: '24px',
                opacity: '0.4'
              }}>
                💬
              </div>
              <h3 style={{
                margin: '0 0 12px 0',
                fontSize: '20px',
                fontWeight: '700',
                color: '#374151'
              }}>
                Select a conversation
              </h3>
              <p style={{ 
                margin: 0, 
                fontSize: '14px',
                color: '#9ca3af'
              }}>
                Choose a chat from the sidebar to start messaging
              </p>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        
        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
};

export default VenueOwnerChatSystem;