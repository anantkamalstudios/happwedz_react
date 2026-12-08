import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FiPlus, FiEye, FiEdit, FiTrash2, FiShare, FiCalendar, FiHeart, FiCamera } from "react-icons/fi";
import Swal from "sweetalert2";
import { formatDate } from "../../utils/dateFormat";
import { useSelector } from "react-redux";
import { weddingWebsiteApi } from "../../services/api/weddingWebsiteApi";
import UserDashboardNavbar from "../layouts/UserDashboardNavbar";
import NoIndex from "../common/NoIndex";

const getCoupleTitle = (website) => {
    const bride =
        website?.brideData?.name ||
        website?.brideData?.title ||
        website?.bride?.name ||
        website?.brideName ||
        "";
    const groom =
        website?.groomData?.name ||
        website?.groomData?.title ||
        website?.groom?.name ||
        website?.groomName ||
        "";
    if (bride && groom) return `${bride} & ${groom}`;
    if (bride || groom) return `${bride || groom} — Draft`;
    return website?.isPublished ? "Wedding Website" : "Untitled Draft";
};

const getCoverImage = (website) => {
    const firstSlider = Array.isArray(website?.sliderImages) ? website.sliderImages[0] : null;
    const firstGallery = Array.isArray(website?.galleryImages) ? website.galleryImages[0] : null;
    const candidate =
        firstSlider ||
        firstGallery ||
        website?.brideData?.image ||
        website?.groomData?.image ||
        null;
    if (!candidate) return null;
    return typeof candidate === "string" ? candidate : candidate?.url || candidate?.preview || null;
};

const MyWeddingWebsites = () => {
    const navigate = useNavigate();
    const { token } = useSelector((state) => state.auth);
    const [websites, setWebsites] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    useEffect(() => {
        fetchUserWebsites();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token]);

    /**
     * Every call on this page used to be a bare fetch to /api/..., a path on
     * happywedz.com rather than on the API. The site serves index.html for
     * any unknown path, so the request came back 200 with a page of HTML in
     * it, response.ok was true, parsing it as JSON threw, and the catch wrote
     * to the console. A couple who had just made their website was shown an
     * empty list and no reason for it.
     *
     * weddingWebsiteApi is the same client the form saves through, so the
     * list and the save can no longer disagree about where the API lives.
     */
    const fetchUserWebsites = async () => {
        setLoading(true);
        setLoadError("");
        try {
            const data = await weddingWebsiteApi.getMyWebsites(token);
            setWebsites(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Error fetching websites:', error);
            setLoadError("We could not load your wedding websites just now. Please refresh the page.");
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        const confirmed = await Swal.fire({
            icon: "warning",
            title: "Delete wedding website?",
            text: "This action cannot be undone.",
            showCancelButton: true,
            confirmButtonText: "Yes, delete",
            cancelButtonText: "Cancel",
            confirmButtonColor: "#dc3545",
        });
        if (!confirmed.isConfirmed) return;

        try {
            await weddingWebsiteApi.deleteWebsite(id, token);
            setWebsites((prev) => prev.filter((website) => website.id !== id));
            Swal.fire({
                icon: "success",
                text: "Wedding website deleted.",
                timer: 1500,
                showConfirmButton: false,
            });
        } catch (error) {
            console.error('Error deleting website:', error);
            Swal.fire({
                icon: "error",
                text: "Error deleting website",
                timer: 1500,
            });
        }
    };

    const handlePublish = async (id) => {
        try {
            const result = await weddingWebsiteApi.publishWebsite(id, token);
            setWebsites(websites.map(website =>
                website.id === id ? { ...website, isPublished: true, websiteUrl: result.websiteUrl || website.websiteUrl } : website
            ));
            Swal.fire({
                icon: "success",
                text: "Website published successfully!",
                timer: 1500
            })
        } catch (error) {
            console.error('Error publishing website:', error);
            // alert('Error publishing website');
            Swal.fire({
                icon:"error",
                text:"Error publishing website",
                timer:1500
            })
        }
    };

    if (loading) {
        return (
            <div className="d-flex justify-content-center align-items-center min-vh-100">
                <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Loading...</span>
                </div>
            </div>
        );
    }

    return (
        <>
        <NoIndex />
        <UserDashboardNavbar />
        <div className="my-wedding-websites">
            <style>{`
                .my-wedding-websites {
                    background: linear-gradient(135deg, #fdfbfb 0%, #f8f4f1 100%);
                    min-height: 100vh;
                    padding: 36px 0 60px;
                }
                
                .my-wedding-websites .websites-header {
                    background: white;
                    border-radius: 20px;
                    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.08);
                    padding: 36px 28px;
                    margin-bottom: 30px;
                    text-align: center;
                }
                
                .my-wedding-websites .header-title {
                    font-size: 2.3rem;
                    font-weight: 700;
                    color: #2d2d2d;
                    margin-bottom: 12px;
                    font-family: 'Georgia', serif;
                }
                
                .my-wedding-websites .header-subtitle {
                    font-size: 1.05rem;
                    color: #666;
                    margin-bottom: 24px;
                }
                
                .my-wedding-websites .create-btn {
                    background: linear-gradient(135deg, #ff6b9d 0%, #e91e63 100%);
                    border: none;
                    border-radius: 25px;
                    padding: 12px 28px;
                    color: white;
                    font-weight: 600;
                    font-size: 1.05rem;
                    transition: all 0.25s ease;
                    display: inline-flex;
                    align-items: center;
                    gap: 10px;
                    cursor: pointer;
                }
                
                .my-wedding-websites .create-btn:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 5px 15px rgba(255, 107, 157, 0.4);
                    color: white;
                }
                
                .my-wedding-websites .websites-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
                    gap: 28px;
                }
                
                .my-wedding-websites .website-card {
                    background: white;
                    border-radius: 20px;
                    box-shadow: 0 10px 35px rgba(0, 0, 0, 0.08);
                    overflow: hidden;
                    transition: all 0.3s ease;
                    display: flex;
                    flex-direction: column;
                }
                
                .my-wedding-websites .website-card:hover {
                    transform: translateY(-4px);
                    box-shadow: 0 15px 45px rgba(0, 0, 0, 0.13);
                }
                
                .my-wedding-websites .mww-card-cover {
                    height: 190px;
                    background: linear-gradient(135deg, #ff6b9d 0%, #e91e63 100%);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                    font-size: 3rem;
                    position: relative;
                    overflow: hidden;
                }

                .my-wedding-websites .mww-card-cover img {
                    width: 100%;
                    height: 100%;
                    object-fit: cover;
                    display: block;
                }
                
                .my-wedding-websites .mww-card-content {
                    padding: 22px;
                    display: flex;
                    flex-direction: column;
                    flex: 1;
                }
                
                .my-wedding-websites .mww-card-title {
                    font-size: 1.25rem;
                    font-weight: 600;
                    color: #2d2d2d;
                    margin: 0 0 10px;
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }

                .my-wedding-websites .mww-card-title svg {
                    flex-shrink: 0;
                    color: #e91e63;
                }
                
                .my-wedding-websites .mww-card-date {
                    color: #666;
                    font-size: 0.92rem;
                    margin-bottom: 14px;
                    display: flex;
                    align-items: center;
                    gap: 6px;
                }
                
                .my-wedding-websites .mww-card-status {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    margin-bottom: 18px;
                }
                
                .my-wedding-websites .mww-status-badge {
                    display: inline-flex;
                    align-items: center;
                    padding: 4px 12px;
                    border-radius: 20px;
                    font-size: 12px;
                    font-weight: 600;
                }
                
                .my-wedding-websites .mww-status-published {
                    background: #d4edda;
                    color: #155724;
                }
                
                .my-wedding-websites .mww-status-draft {
                    background: #fff3cd;
                    color: #856404;
                }
                
                .my-wedding-websites .mww-card-actions {
                    display: flex;
                    gap: 8px;
                    flex-wrap: wrap;
                    margin-top: auto;
                }
                
                .my-wedding-websites .mww-action-btn {
                    width: auto;
                    height: auto;
                    border: none;
                    border-radius: 10px;
                    padding: 8px 13px;
                    font-size: 0.875rem;
                    font-weight: 600;
                    line-height: 1.2;
                    white-space: nowrap;
                    cursor: pointer;
                    transition: all 0.2s ease;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 6px;
                }
                
                .my-wedding-websites .mww-btn-primary {
                    background: #0d6efd;
                    color: white;
                }
                
                .my-wedding-websites .mww-btn-guest-photos {
                    background: #fff0f5;
                    color: #e91e63;
                    border: 1px solid #f7c6d8;
                }
                
                .my-wedding-websites .mww-btn-guest-photos:hover {
                    background: #ffe3ed;
                    transform: translateY(-1px);
                }
                
                .my-wedding-websites .mww-btn-primary:hover {
                    background: #0b5ed7;
                    transform: translateY(-1px);
                }
                
                .my-wedding-websites .mww-btn-success {
                    background: #198754;
                    color: white;
                }
                
                .my-wedding-websites .mww-btn-success:hover {
                    background: #157347;
                    transform: translateY(-1px);
                }
                
                .my-wedding-websites .mww-btn-danger {
                    background: #dc3545;
                    color: white;
                }
                
                .my-wedding-websites .mww-btn-danger:hover {
                    background: #bb2d3b;
                    transform: translateY(-1px);
                }
                
                .my-wedding-websites .mww-btn-secondary {
                    background: #6c757d;
                    color: white;
                }
                
                .my-wedding-websites .mww-btn-secondary:hover {
                    background: #5c636a;
                    transform: translateY(-1px);
                }
                
                .my-wedding-websites .empty-state {
                    text-align: center;
                    padding: 60px 20px;
                    background: white;
                    border-radius: 20px;
                    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.08);
                }
                
                .my-wedding-websites .empty-icon {
                    font-size: 4rem;
                    color: #ddd;
                    margin-bottom: 20px;
                }
                
                .my-wedding-websites .empty-title {
                    font-size: 1.5rem;
                    color: #666;
                    margin-bottom: 10px;
                }
                
                .my-wedding-websites .empty-subtitle {
                    color: #999;
                    margin-bottom: 30px;
                }
                
                @media (max-width: 768px) {
                    .my-wedding-websites .header-title {
                        font-size: 1.85rem;
                    }
                    
                    .my-wedding-websites .mww-action-btn {
                        flex: 1 1 calc(50% - 4px);
                    }
                }
            `}</style>

            <div className="container">
                <div className="websites-header">
                    <h1 className="header-title">My Wedding Websites</h1>
                    <p className="header-subtitle">Manage and share your beautiful wedding websites</p>
                    <button
                        className="create-btn"
                        onClick={() => navigate('/choose-template')}
                    >
                        <FiPlus /> Create New Website
                    </button>
                </div>

                {loadError ? (
                    /* Not the same thing as having none. Telling a couple who
                       has three websites that they have none is worse than
                       telling them the list would not load. */
                    <div className="empty-state">
                        <FiHeart className="empty-icon" />
                        <h3 className="empty-title">Could not load your websites</h3>
                        <p className="empty-subtitle">{loadError}</p>
                        <button className="create-btn" onClick={fetchUserWebsites}>
                            Try again
                        </button>
                    </div>
                ) : websites.length === 0 ? (
                    <div className="empty-state">
                        <FiHeart className="empty-icon" />
                        <h3 className="empty-title">No wedding websites yet</h3>
                        <p className="empty-subtitle">Create your first wedding website to get started</p>
                        <button
                            className="create-btn"
                            onClick={() => navigate('/choose-template')}
                        >
                            <FiPlus /> Create Your First Website
                        </button>
                    </div>
                ) : (
                    <div className="websites-grid">
                        {websites.map(website => {
                            const coverImage = getCoverImage(website);
                            const dateLabel = website.weddingDate
                                ? formatDate(website.weddingDate)
                                : "Wedding date not set";
                            return (
                            <div key={website.id} className="website-card">
                                <div className="mww-card-cover">
                                    {coverImage ? (
                                        <img src={coverImage} alt={getCoupleTitle(website)} />
                                    ) : (
                                        <FiHeart />
                                    )}
                                </div>
                                <div className="mww-card-content">
                                    <h3 className="mww-card-title">
                                        <FiHeart />
                                        <span>{getCoupleTitle(website)}</span>
                                    </h3>
                                    <div className="mww-card-date">
                                        <FiCalendar />
                                        <span>{dateLabel}</span>
                                    </div>
                                    <div className="mww-card-status">
                                        <span className={`mww-status-badge ${website.isPublished ? 'mww-status-published' : 'mww-status-draft'}`}>
                                            {website.isPublished ? 'Published' : 'Draft'}
                                        </span>
                                    </div>
                                    <div className="mww-card-actions">
                                        <button
                                            type="button"
                                            className="mww-action-btn mww-btn-primary"
                                            onClick={() => navigate(`/wedding-website/${website.id}`)}
                                        >
                                            <FiEye /> View
                                        </button>
                                        <button
                                            type="button"
                                            className="mww-action-btn mww-btn-secondary"
                                            onClick={() => navigate(`/wedding-form/${website.templateId}?edit=${website.id}`)}
                                        >
                                            <FiEdit /> Edit
                                        </button>
                                        {!website.isPublished ? (
                                            <button
                                                type="button"
                                                className="mww-action-btn mww-btn-success"
                                                onClick={() => handlePublish(website.id)}
                                            >
                                                <FiShare /> Publish
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                className="mww-action-btn mww-btn-success"
                                                onClick={() => {
                                                    const url = weddingWebsiteApi.getPublicUrl(website.websiteUrl);
                                                    navigator.clipboard?.writeText(url);
                                                    Swal.fire({
                                                        icon: "success",
                                                        text: "Website link copied to clipboard!",
                                                        timer: 1500,
                                                    });
                                                }}
                                            >
                                                <FiShare /> Share
                                            </button>
                                        )}
                                        {/* Where the printable QR code and the
                                            approval queue live. On the card
                                            rather than inside the website
                                            editor, because a couple comes back
                                            to this after the website is done. */}
                                        <button
                                            type="button"
                                            className="mww-action-btn mww-btn-guest-photos"
                                            onClick={() => navigate(`/my-wedding-websites/${website.id}/guest-photos`)}
                                        >
                                            <FiCamera /> Guest photos
                                        </button>
                                        <button
                                            type="button"
                                            className="mww-action-btn mww-btn-danger"
                                            onClick={() => handleDelete(website.id)}
                                        >
                                            <FiTrash2 /> Delete
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );})}
                    </div>
                )}
            </div>
        </div>
        </>
    );
};

export default MyWeddingWebsites;
